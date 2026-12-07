import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

const baseURL = "https://news.ycombinator.com"

export function parseShowHN(html: string): NewsItem[] {
  const $ = cheerio.load(html)
  const items: NewsItem[] = []
  $(".athing").each((_, element) => {
    const row = $(element)
    const id = row.attr("id")
    const link = row.find(".titleline a").first()
    const original = link.text().trim().replace(/^Show HN:\s*/i, "")
    if (!id || !/^\d+$/.test(id) || !original) return
    const discussionUrl = `${baseURL}/item?id=${id}`
    let url: URL
    try {
      url = new URL(link.attr("href") || discussionUrl, baseURL)
    } catch {
      return
    }
    if (!["https:", "http:"].includes(url.protocol)) return
    const details = row.next().find(".subtext")
    const score = /^(\d+)\s+points?$/.exec(details.find(".score").text().trim())
    const commentLink = details.find("a").filter((_, el) => /^(?:\d+\s+comments?|discuss)$/.test($(el).text().trim())).last().text().trim()
    const comments = commentLink === "discuss" ? 0 : /^(\d+)\s+comments?$/.exec(commentLink)?.[1]
    const timestamp = details.find(".age").attr("title")?.split(" ")[0]
    const date = timestamp ? Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(timestamp) ? timestamp : `${timestamp}Z`) : Number.NaN
    const parts = original.split(/\s+[–—]\s+|\s+-\s+/)
    items.push({
      id,
      title: parts[0],
      url: url.href,
      pubDate: Number.isFinite(date) ? date : undefined,
      extra: {
        product: {
          platform: "showhn",
          description: parts.length > 1 ? parts.slice(1).join(" — ") : undefined,
          votes: score ? Number(score[1]) : null,
          comments: comments === undefined ? null : Number(comments),
          discussionUrl,
        },
      },
    })
  })
  if (!items.length) throw new Error("Show HN returned no recognizable products")
  return items.slice(0, 30)
}

export interface ShowHNItem {
  id: number
  type?: string
  title?: string
  url?: string
  score?: number
  descendants?: number
  time?: number
  deleted?: boolean
  dead?: boolean
}

export function parseShowHNItems(posts: (ShowHNItem | null)[]): NewsItem[] {
  const items = posts.flatMap((post): NewsItem[] => {
    if (!post || post.deleted || post.dead || post.type !== "story" || !post.title || !Number.isSafeInteger(post.id)) return []
    const original = cheerio.load(post.title).text().trim().replace(/^Show HN:\s*/i, "")
    if (!original) return []
    const discussionUrl = `${baseURL}/item?id=${post.id}`
    let url: URL
    try {
      url = new URL(post.url || discussionUrl)
    } catch {
      return []
    }
    if (!["https:", "http:"].includes(url.protocol)) return []
    const parts = original.split(/\s+[–—]\s+|\s+-\s+/)
    const count = (value?: number) => Number.isInteger(value) && value! >= 0 ? value! : null
    return [{
      id: String(post.id),
      title: parts[0],
      url: url.href,
      pubDate: typeof post.time === "number" && Number.isFinite(post.time) && post.time > 0 ? post.time * 1000 : undefined,
      extra: { product: {
        platform: "showhn",
        description: parts.length > 1 ? parts.slice(1).join(" — ") : undefined,
        votes: count(post.score),
        comments: count(post.descendants),
        discussionUrl,
      } },
    }]
  })
  if (!items.length) throw new Error("Show HN API returned no products")
  return items.slice(0, 30)
}
