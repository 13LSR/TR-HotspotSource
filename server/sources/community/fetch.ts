import { communityPublicMessage } from "@shared/community"
import type { NewsItem } from "@shared/types"
import type { CommunityState, CommunityStore } from "./store"
import { communityAccounts } from "./accounts"
import { WINDOW_MS, latestPosts, parseRecords } from "./parser"

export const DATASET = "gd_lwxkxvnf1cynvib9co"
export const SETUP_MESSAGE = "社区音量尚未配置：请设置 BRIGHTDATA_API_KEY，并提供可读取免费额度的密钥；需要 D1 缓存。详见 docs/community.md。"
export interface RequestOptions {
  method?: "POST"
  query?: Record<string, string>
  body?: unknown
  billing?: boolean
}
interface Options {
  store: CommunityStore
  monthlyLimit: number
  now: () => number
  request: (path: string, options?: RequestOptions) => Promise<unknown>
}
export function monthlyLimit(value?: string) {
  if (!value) return 0
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= 4000 ? n : 0
}
function snapshot(state: CommunityState, message?: string, retryAfterMs?: number) {
  return { items: state.items, updatedTime: state.updated, info: { community: { message: communityPublicMessage(message || state.message), retryAfterMs } } }
}
export async function fetchCommunity({ store, monthlyLimit: budget, now, request }: Options) {
  const owner = crypto.randomUUID()
  const state = await store.claim(owner, now())
  if (!state) return snapshot(await store.read(), "正在处理共享抓取任务，请稍候。", 30000)
  try {
    if (state.phase === "uncertain") return snapshot(state, "上次提交结果不确定，已停止自动提交。请在 Bright Data 控制台核对任务后按文档恢复。")
    if (state.phase === "idle" && budget === 0) return snapshot(state, "社区音量：尚未启用自动抓取，本项目月度记录预算为 0；此状态未检查 Bright Data 账户是否可用。")
    if (state.nextAt > now()) return snapshot(state, undefined, state.phase === "idle" ? undefined : Math.max(30000, state.nextAt - now()))

    const trigger = async (input: Record<string, unknown>[], phase: "discover" | "collect") => {
      const month = new Date(now()).toISOString().slice(0, 7)
      if (state.month !== month) {
        state.month = month
        state.used = 0
      }
      if (state.used + input.length > budget) throw new Error("社区音量：已达本项目月度记录预算，暂缓抓取。")
      const credits = await request("/trials/free_tier", { billing: true }) as { is_enabled?: boolean, left_credits?: number }
      // Leave headroom for rounding and account-wide usage. Never fall back to paid mode.
      if (credits?.is_enabled !== true || !Number.isSafeInteger(credits.left_credits) || credits.left_credits! < input.length + 100)
        throw new Error("社区音量：免费额度未启用或余额不足，已停止提交。")
      state.used += input.length
      state.phase = "uncertain"
      state.snapshot = undefined
      state.started = now()
      state.limit = input.length
      await store.save(owner, state) // Persist reservation BEFORE the billable request.
      const result = await request("/datasets/v3/trigger", {
        method: "POST",
        query: { dataset_id: DATASET, notify: "false", include_errors: "true", ...(phase === "discover" ? { type: "discover_new", discover_by: "profile_url" } : {}) },
        body: { input, limit_per_input: 1 },
      }) as { snapshot_id?: string }
      if (!result || typeof result.snapshot_id !== "string" || !/^sd_[\w-]+$/.test(result.snapshot_id)) throw new Error("社区音量：提交结果不确定。")
      state.snapshot = result.snapshot_id
      state.phase = phase
      state.nextAt = now() + 30000
      state.message = "正在异步抓取官方账号动态，稍后自动检查；首次抓取可能需要数分钟。"
      await store.save(owner, state)
      return snapshot(state, undefined, 30000)
    }

    if (state.phase === "idle") {
      state.pending = []
      state.errors = 0
      state.diagnostics = []
      const date = (time: number) => new Date(time).toISOString().slice(0, 10)
      return await trigger(communityAccounts.map(handle => ({
        url: `https://x.com/${handle}`,
        num_of_posts: 1,
        include_reposts: false,
        start_date: date(now() - WINDOW_MS),
        end_date: date(now()),
      })), "discover")
    }
    const progress = await request(`/datasets/v3/progress/${state.snapshot}`) as { status?: string }
    if (progress?.status === "running" || progress?.status === "starting") {
      const elapsed = now() - (state.started ?? now())
      if (elapsed >= 6 * 3600000) {
        state.phase = "uncertain"
        state.message = "任务超过 6 小时仍未完成，已暂停自动检查；请核对控制台中的原任务。"
        await store.save(owner, state)
        return snapshot(state)
      }
      const retryAfter = elapsed >= 600000 ? 900000 : 30000
      state.nextAt = now() + retryAfter
      await store.save(owner, state)
      return snapshot(state, undefined, retryAfter)
    }
    if (progress?.status === "failed" || progress?.status === "canceled") {
      state.phase = "idle"
      state.nextAt = now() + 86400000
      state.message = "抓取任务失败或取消，保留已有内容；24 小时后再尝试。"
      await store.save(owner, state)
      return snapshot(state)
    }
    if (progress?.status !== "ready") throw new Error("社区音量：无法确认任务状态，稍后重试查询。")
    const records = await request(`/datasets/v3/snapshot/${state.snapshot}`, { query: { format: "json" } })
    if (!Array.isArray(records)) throw new Error("社区音量：返回格式异常，稍后重试读取。")
    if (records.length > (state.limit ?? communityAccounts.length)) {
      state.phase = "uncertain"
      throw new Error("社区音量：返回数量超出预算预期，已暂停提交，请核对任务。")
    }
    const parsed = parseRecords(records, now())
    state.diagnostics = [...(state.diagnostics ?? []), ...parsed.diagnostics]
    if (state.phase === "discover" && parsed.urls.length) {
      state.pending = parsed.items
      state.errors = parsed.errors
      return await trigger(parsed.urls.map(url => ({ url })), "collect")
    }
    const failures = (state.errors ?? 0) + parsed.errors + parsed.urls.length
    const received = [...(state.pending ?? []), ...parsed.items]
    if (received.length || !failures) {
      state.items = latestPosts([...state.items, ...received] as NewsItem[], now())
      state.updated = now()
    }
    state.diagnostics.push(...parsed.urls.map(url => ({ handle: new URL(url).pathname.split("/")[1], reason: "missing-body" as const })))
    state.phase = "idle"
    state.pending = []
    state.nextAt = now() + 86400000
    state.message = undefined
    await store.save(owner, state)
    return snapshot(state)
  } catch (error) {
    state.message = state.phase === "uncertain"
      ? "提交或返回数量存在不确定情况，已停止自动重试。请核对 Bright Data 控制台任务，避免重复计费。"
      : error instanceof Error && error.message.startsWith("社区音量") ? error.message : "社区音量：无法读取接口，请检查密钥权限、免费额度或网络；15 分钟后可重试。"
    state.nextAt = now() + 900000
    await store.save(owner, state)
    return snapshot(state, undefined, state.phase === "uncertain" ? undefined : 900000)
  } finally {
    await store.release(owner)
  }
}
