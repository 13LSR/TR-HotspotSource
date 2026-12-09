import { COMMUNITY_POST_LIMIT } from "@shared/community"
import type { NewsItem } from "@shared/types"
import { communityAccounts } from "./accounts"

const allowed = new Set(communityAccounts.map(handle => handle.toLowerCase()))
const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null
export const WINDOW_MS = 3 * 86400000

export function postIdentity(value: unknown) {
  if (typeof value !== "string") return
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || !["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(url.hostname)) return
    const match = /^\/(\w+)\/status\/(\d+)\/?$/.exec(url.pathname)
    if (!match || !allowed.has(match[1].toLowerCase())) return
    return { handle: match[1], id: match[2], url: `https://x.com/${match[1]}/status/${match[2]}` }
  } catch {
    return undefined
  }
}

export interface CommunityDiagnostic {
  reason: "empty-period" | "page-404" | "upstream-error" | "invalid-record" | "missing-body"
  handle?: string
}
function diagnosticHandle(row: any): string | undefined {
  const value = row?.input?.url || row?.url
  if (typeof value !== "string") return
  try {
    const url = new URL(value)
    const handle = url.pathname.split("/")[1]
    if (["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(url.hostname) && allowed.has(handle.toLowerCase())) return handle
  } catch { /* Invalid upstream URLs have no trusted account attribution. */ }
}

export function parseRecords(value: unknown, now: number) {
  if (!Array.isArray(value)) throw new Error("社区音量：抓取结果格式异常。")
  const items: NewsItem[] = []
  const urls = new Set<string>()
  let errors = 0
  const diagnostics: CommunityDiagnostic[] = []
  for (const row of value) {
    if (!row || typeof row !== "object" || row.error || row.errors) {
      errors++
      const message = typeof row?.error === "string" ? row.error : ""
      // Both empty windows and HTTP 404s arrive as error_code=dead_page.
      diagnostics.push({ handle: diagnosticHandle(row), reason: /No public posts were found.*specified period/i.test(message) ? "empty-period" : /404 status code/i.test(message) ? "page-404" : "upstream-error" })
      continue
    }
    const identity = postIdentity(row.url)
    if (!identity || row.is_repost === true || row.parent_post_details?.id) continue
    if (row.description === undefined) {
      urls.add(identity.url)
      continue
    }
    const date = typeof row.date_posted === "string" ? Date.parse(row.date_posted) : Number.NaN
    if (typeof row.description !== "string" || !row.description.trim() || !Number.isFinite(date)) {
      errors++
      diagnostics.push({ handle: diagnosticHandle(row), reason: "invalid-record" })
      continue
    }
    if (date < now - WINDOW_MS || date > now + 300000) continue
    const handle = typeof row.user_posted === "string" ? row.user_posted.replace(/^@/, "") : identity.handle
    if (handle.toLowerCase() !== identity.handle.toLowerCase()) {
      errors++
      diagnostics.push({ handle: diagnosticHandle(row), reason: "invalid-record" })
      continue
    }
    items.push({
      id: identity.id,
      title: row.description,
      url: identity.url,
      pubDate: date,
      extra: { community: {
        name: typeof row.name === "string" ? row.name : handle,
        handle,
        avatar: typeof row.profile_image_link === "string" && /^https:\/\/pbs\.twimg\.com\//i.test(row.profile_image_link) ? row.profile_image_link : undefined,
        likes: count(row.likes),
        reposts: count(row.reposts),
      } },
    })
  }
  return { items, urls: [...urls], errors, diagnostics }
}

export function latestPosts(items: NewsItem[], now: number): NewsItem[] {
  return [...new Map(items.map(item => [String(item.id), item])).values()]
    .filter(item => Number(item.pubDate) >= now - WINDOW_MS && Number(item.pubDate) <= now + 300000)
    .sort((a, b) => Number(b.pubDate) - Number(a.pubDate))
    .slice(0, COMMUNITY_POST_LIMIT)
}
