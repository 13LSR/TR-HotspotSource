import { afterEach, describe, expect, it, vi } from "vitest"
import { createDatabase } from "db0"
import sqlite from "db0/connectors/better-sqlite3"
import { applyTranslations, translationTexts } from "@shared/translation"
import { COMMUNITY_POST_LIMIT, communityPublishers, communitySections, publishersForHandle } from "@shared/community"
import { communityAccounts } from "./accounts"
import { fetchCommunity, monthlyLimit } from "./fetch"
import { latestPosts, parseRecords, postIdentity } from "./parser"
import { CommunityStore } from "./store"

const NOW = Date.UTC(2026, 11, 8, 10)
const row = (id = "123") => ({ url: `https://x.com/OpenAI/status/${id}`, description: "Introducing a new developer toolkit", user_posted: "OpenAI", name: "OpenAI", date_posted: new Date(NOW).toISOString(), likes: 42, reposts: 3, profile_image_link: "https://pbs.twimg.com/avatar.jpg" })
const databases: ReturnType<typeof createDatabase>[] = []
afterEach(async () => {
  for (const db of databases.splice(0)) await db.dispose()
})
async function setup(budget = 4000) {
  const db = createDatabase(sqlite({ name: ":memory:" }))
  databases.push(db)
  const store = new CommunityStore(db)
  await store.init()
  let time = NOW
  const request = vi.fn<(...args: any[]) => Promise<unknown>>()
  const run = () => fetchCommunity({ store, monthlyLimit: budget, now: () => time, request })
  const advance = (ms = 31000) => {
    time += ms
  }
  const start = async () => {
    request.mockResolvedValueOnce({ is_enabled: true, left_credits: 5000 }).mockResolvedValueOnce({ snapshot_id: "sd_first" })
    return run()
  }
  return { store, request, run, advance, start }
}

describe("community registry", () => {
  it("covers all sections, shares account requests and keeps every publisher mapped", () => {
    expect(communityPublishers.filter(p => p.section === "models")).toHaveLength(46)
    expect(communityPublishers.filter(p => p.section === "products")).toHaveLength(25)
    expect(communityPublishers.every(p => p.handles.length > 0)).toBe(true)
    expect(communityAccounts).toHaveLength(67)
    expect(new Set(communityAccounts.map(h => h.toLowerCase())).size).toBe(communityAccounts.length)
    for (const [section, config] of Object.entries(communitySections)) {
      for (const group of Object.keys(config.groups))
        expect(communityPublishers.some(p => p.section === section && p.group === group)).toBe(true)
    }
    expect(publishersForHandle("OPENAI").map(p => p.name)).toEqual(["OpenAI", "OpenAI Codex"])
    expect(communityAccounts).toEqual(expect.arrayContaining(["XiaomiMiMo", "intern_lm", "iflytek1999", "Kwai_Kolors", "opengvlab", "cursor_ai", "Alibaba_Wan"]))
  })
})

describe("community parsing", () => {
  it("distinguishes empty date windows from 404s with the same upstream code", () => {
    const result = parseRecords([
      { input: { url: "https://x.com/OpenAI" }, error_code: "dead_page", error: "No public posts were found in the profile for the specified period." },
      { input: { url: "https://x.com/cursor_ai" }, error_code: "dead_page", error: "The navigation resulted in a dead page (404 status code)" },
    ], NOW)
    expect(result.diagnostics).toEqual([{ handle: "OpenAI", reason: "empty-period" }, { handle: "cursor_ai", reason: "page-404" }])
    expect(result.errors).toBe(2)
  })
  it("includes posts beyond the previous top 30 in translation without duplicating them by category", () => {
    const items = parseRecords(Array.from({ length: COMMUNITY_POST_LIMIT + 10 }, (_, i) => ({ ...row(String(i)), description: `New developer toolkit number ${i}` })), NOW).items
    const texts = translationTexts("community", items)
    expect(texts).toHaveLength(COMMUNITY_POST_LIMIT)
    expect(texts.some(t => t.original.includes("number 31"))).toBe(true)
  })
  it("restricts URLs and publishers, checks dates and metrics", () => {
    expect(postIdentity("https://x.com.evil.test/OpenAI/status/1")).toBeUndefined()
    expect(postIdentity("http://x.com/OpenAI/status/1")).toBeUndefined()
    expect(postIdentity("https://x.com/unknown/status/1")).toBeUndefined()
    const result = parseRecords([row(), { ...row("2"), user_posted: "other" }, { ...row("3"), date_posted: "2020-01-01" }, { ...row("4"), is_repost: true }, { ...row("5"), likes: -1, reposts: "10", profile_image_link: "javascript:alert(1)" }], NOW)
    expect(result.items).toHaveLength(2)
    expect(result.errors).toBe(1)
    expect(result.items[1].extra?.community).toMatchObject({ likes: null, reposts: null, avatar: undefined })
  })
  it("recognizes URL-only discovery and errors without inventing posts", () => {
    expect(parseRecords([{ url: row().url }, { error: "private" }], NOW)).toEqual({ items: [], urls: [row().url], errors: 1, diagnostics: [{ handle: undefined, reason: "upstream-error" }] })
    expect(() => parseRecords({}, NOW)).toThrow()
    expect(parseRecords([{ ...row(), parent_post_details: { post_id: "123" } }], NOW).items).toHaveLength(1)
  })
  it("deduplicates and caps recent posts", () => {
    const items = parseRecords(Array.from({ length: COMMUNITY_POST_LIMIT + 20 }, (_, i) => row(String(i))), NOW).items
    expect(latestPosts([...items, ...items], NOW)).toHaveLength(COMMUNITY_POST_LIMIT)
    expect(latestPosts(items, NOW + 4 * 86400000)).toEqual([])
  })
  it("does not change translation identity when engagement changes", () => {
    const items = parseRecords([row()], NOW).items
    const changed = parseRecords([{ ...row(), likes: 100, reposts: 20 }], NOW).items
    expect(translationTexts("community", items)).toEqual(translationTexts("community", changed))
    const text = translationTexts("community", items)[0]
    expect(applyTranslations("community", items, [{ ...text, translated: "推出新的开发者工具包" }])[0].title).toBe("推出新的开发者工具包")
  })
})

describe("community shared jobs and spending protection", () => {
  it("hides retired messages from persisted snapshots without making another request", async () => {
    const s = await setup()
    const state = await s.store.claim("seed", NOW)
    await s.store.save("seed", { ...state!, items: parseRecords([row()], NOW).items, updated: NOW - 1000, nextAt: NOW + 86400000, message: "本次有26条结果未能取得正文：显示已取得的内容，24小时后再次采样。" })
    await s.store.release("seed")
    const result = await s.run()
    expect(result.items).toHaveLength(1)
    expect(result.info.community.message).toBeUndefined()
    expect(s.request).not.toHaveBeenCalled()
    expect((await s.store.read()).nextAt).toBe(NOW + 86400000)
  })
  it("claims one lease and prevents a previous owner overwriting it", async () => {
    const { store } = await setup()
    const claims = await Promise.all([store.claim("a", NOW), store.claim("b", NOW)])
    expect(claims.filter(Boolean)).toHaveLength(1)
    const next = await store.claim("c", NOW + 61000)
    expect(next).toBeDefined()
    await expect(store.save("a", next!)).rejects.toThrow()
    await store.release("a")
    expect(await store.claim("d", NOW + 61001)).toBeUndefined()
  })
  it("rejects invalid budgets and disabled or insufficient free credits", async () => {
    expect(monthlyLimit()).toBe(0)
    expect(monthlyLimit("0")).toBe(0)
    expect(monthlyLimit("4000")).toBe(4000)
    expect(monthlyLimit("5000")).toBe(0)
    expect(monthlyLimit("NaN")).toBe(0)
    for (const credits of [{ is_enabled: false, left_credits: 5000 }, { is_enabled: true, left_credits: 10 }, { is_enabled: true, left_credits: "5000" }]) {
      const s = await setup()
      s.request.mockResolvedValue(credits)
      await s.run()
      expect(s.request).toHaveBeenCalledTimes(1)
      expect((await s.store.read()).used).toBe(0)
    }
    const zero = await setup(0)
    await zero.run()
    expect(zero.request).not.toHaveBeenCalled()
  })
  it("reserves before submitting and never resubmits an unknown outcome", async () => {
    const s = await setup()
    s.request.mockResolvedValueOnce({ is_enabled: true, left_credits: 5000 }).mockImplementationOnce(async () => {
      expect((await s.store.read()).phase).toBe("uncertain")
      expect((await s.store.read()).used).toBe(communityAccounts.length)
      throw new Error("request timed out; secret must not leak")
    })
    const result = await s.run()
    expect(result.info.community.message).not.toContain("secret")
    s.advance(86400000)
    await s.run()
    expect(s.request).toHaveBeenCalledTimes(2)
  })
  it("publishes direct discovery data and preserves its timestamp during the daily interval", async () => {
    const s = await setup()
    await s.start()
    s.advance()
    s.request.mockResolvedValueOnce({ status: "ready" }).mockResolvedValueOnce([row()])
    const result = await s.run()
    expect(result.items).toHaveLength(1)
    expect(result.updatedTime).toBe(NOW + 31000)
    s.advance()
    expect((await s.run()).updatedTime).toBe(result.updatedTime)
    expect(s.request).toHaveBeenCalledTimes(4)
  })
  it("collects discovered URLs, charges both input batches and preserves partial errors", async () => {
    const s = await setup()
    await s.start()
    s.advance()
    s.request.mockResolvedValueOnce({ status: "ready" }).mockResolvedValueOnce([{ url: row().url }, { error: "private" }]).mockResolvedValueOnce({ is_enabled: true, left_credits: 4800 }).mockResolvedValueOnce({ snapshot_id: "sd_second" })
    await s.run()
    expect((await s.store.read()).phase).toBe("collect")
    expect((await s.store.read()).used).toBe(communityAccounts.length + 1)
    expect(s.request.mock.calls[5][1].body).toEqual({ input: [{ url: row().url }], limit_per_input: 1 })
    s.advance()
    s.request.mockResolvedValueOnce({ status: "ready" }).mockResolvedValueOnce([row()])
    const result = await s.run()
    expect(result.items).toHaveLength(1)
    expect(result.info.community.message).toBeUndefined()
    expect((await s.store.read()).diagnostics).toEqual([{ reason: "upstream-error" }])
  })
  it("retains the last successful timestamp after all records fail", async () => {
    const s = await setup()
    const state = await s.store.claim("seed", NOW)
    await s.store.save("seed", { ...state!, items: parseRecords([row()], NOW).items, updated: NOW - 1000 })
    await s.store.release("seed")
    await s.start()
    s.advance()
    s.request.mockResolvedValueOnce({ status: "ready" }).mockResolvedValueOnce([{ error: "failed" }])
    const result = await s.run()
    expect(result.updatedTime).toBe(NOW - 1000)
    expect(result.items).toHaveLength(1)
  })
  it("pauses on excessive results or a job running beyond six hours", async () => {
    const s = await setup()
    await s.start()
    s.advance()
    s.request.mockResolvedValueOnce({ status: "ready" }).mockResolvedValueOnce(Array.from({ length: communityAccounts.length + 1 }, () => row()))
    await s.run()
    expect((await s.store.read()).phase).toBe("uncertain")
    const t = await setup()
    await t.start()
    t.advance(6 * 3600000)
    t.request.mockResolvedValueOnce({ status: "running" })
    await t.run()
    expect((await t.store.read()).phase).toBe("uncertain")
  })
  it("resets the project reservation only at a new UTC month", async () => {
    const s = await setup()
    const state = await s.store.claim("seed", NOW)
    await s.store.save("seed", { ...state!, month: "2026-11", used: 4000 })
    await s.store.release("seed")
    await s.start()
    expect((await s.store.read()).used).toBe(communityAccounts.length)
    expect((await s.store.read()).month).toBe("2026-12")
  })
})
