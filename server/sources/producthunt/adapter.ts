import { XMLParser } from "fast-xml-parser"
import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

interface Post {
  id: string
  name: string
  tagline?: string
  votesCount?: number
  commentsCount?: number
  createdAt?: string
  url: string
}

export interface ProductHuntResponse {
  errors?: unknown[]
  data?: { posts?: { edges?: { node: Post }[] } }
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null
}

function timestamp(value?: string): number | undefined {
  const date = value ? Date.parse(value) : Number.NaN
  return Number.isFinite(date) ? date : undefined
}

function webUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    return ["https:", "http:"].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

export function parseProductHuntAPI(response: ProductHuntResponse): NewsItem[] {
  if (response.errors?.length) throw new Error("Product Hunt API returned errors")
  const items = (response.data?.posts?.edges ?? []).flatMap(({ node: post }) => {
    if (!post?.id || !post.name || !webUrl(post.url)) return []
    return [{
      id: post.id,
      title: post.name,
      url: post.url,
      pubDate: timestamp(post.createdAt),
      extra: {
        product: {
          platform: "producthunt" as const,
          description: post.tagline,
          votes: count(post.votesCount),
          comments: count(post.commentsCount),
          discussionUrl: post.url,
        },
      },
    }]
  })
  if (!items.length) throw new Error("Product Hunt API returned no products")
  return items
}

interface AtomText {
  "#text"?: string
}
interface AtomEntry {
  id?: string
  title?: string | AtomText
  published?: string
  content?: string | AtomText
  summary?: string | AtomText
  link?: { "@_href"?: string, "@_rel"?: string }[]
}
function text(value?: string | AtomText): string {
  return typeof value === "string" ? value : value?.["#text"] ?? ""
}

export function parseProductHuntFeed(xml: string): NewsItem[] {
  const parsed = new XMLParser({
    ignoreAttributes: false,
    isArray: name => name === "entry" || name === "link",
  }).parse(xml) as { feed?: { entry?: AtomEntry[] } }
  const items = (parsed.feed?.entry ?? []).flatMap((entry) => {
    const url = entry.link?.find(link => !link["@_rel"] || link["@_rel"] === "alternate")?.["@_href"]
    const title = text(entry.title)
    if (!entry.id || !title || !webUrl(url)) return []
    const $ = cheerio.load(text(entry.content ?? entry.summary))
    $("script, style").remove()
    const description = ($("p").first().length ? $("p").first().text() : $.root().text()).trim()
    return [{
      id: entry.id,
      title,
      url,
      pubDate: timestamp(entry.published),
      extra: {
        product: {
          platform: "producthunt" as const,
          description,
          votes: null,
          comments: null,
          discussionUrl: url,
        },
      },
    }]
  })
  if (!items.length) throw new Error("Product Hunt feed returned no products")
  return items.slice(0, 30)
}
