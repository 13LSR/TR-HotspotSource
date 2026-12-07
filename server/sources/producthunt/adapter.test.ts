import { describe, expect, it } from "vitest"
import { parseProductHuntAPI, parseProductHuntFeed } from "./adapter"

const post = { id: "1", name: "Tool", tagline: "Make things", url: "https://www.producthunt.com/posts/tool", createdAt: "2026-12-07T08:00:00Z" }

describe("product Hunt products", () => {
  it("maps API votes, comments and publication date including zero", () => {
    const items = parseProductHuntAPI({ data: { posts: { edges: [{ node: { ...post, votesCount: 93, commentsCount: 0 } }] } } })
    expect(items[0]).toMatchObject({ title: "Tool", pubDate: Date.parse(post.createdAt), extra: { product: { votes: 93, comments: 0, description: "Make things" } } })
    expect(parseProductHuntAPI({ data: { posts: { edges: [{ node: post }] } } })[0].extra?.product?.votes).toBeNull()
  })
  it("rejects API errors or empty lists so the source can fall back", () => {
    expect(() => parseProductHuntAPI({ errors: [{ message: "Unauthorized" }] })).toThrow()
    expect(() => parseProductHuntAPI({ data: { posts: { edges: [] } } })).toThrow()
    expect(() => parseProductHuntAPI({ data: { posts: { edges: [{ node: { ...post, url: "javascript:alert(1)" } }] } } })).toThrow()
  })
  it("uses Atom published rather than updated, strips HTML and preserves missing stats", () => {
    const items = parseProductHuntFeed(`<feed><entry><id>tag:post/1</id><title>Tool &amp; Co</title><published>2026-12-05T18:20:33-08:00</published><updated>2026-12-07T11:16:55-08:00</updated><link rel="self" href="https://example.com/feed"/><link rel="alternate" href="https://www.producthunt.com/products/tool"/><content type="html">&lt;p&gt;Build &amp;amp; ship&lt;/p&gt;&lt;p&gt;Discussion | Link&lt;/p&gt;</content></entry></feed>`)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ title: "Tool & Co", pubDate: Date.parse("2026-12-05T18:20:33-08:00"), extra: { product: { description: "Build & ship", votes: null, comments: null } } })
  })
  it("does not invent publication dates or accept non-feed error pages", () => {
    expect(() => parseProductHuntFeed("<html>Access denied</html>")).toThrow()
    const items = parseProductHuntFeed("<feed><entry><id>1</id><title>Tool</title><updated>2026-12-07</updated><link href=\"https://example.com\"/></entry></feed>")
    expect(items[0].pubDate).toBeUndefined()
  })
})
