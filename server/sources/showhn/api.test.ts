import { describe, expect, it } from "vitest"
import { parseShowHNItems } from "./adapter"

describe("show HN official API fallback", () => {
  it("preserves ranking and maps actual points, comments and publication time", () => {
    const items = parseShowHNItems([
      { id: 2, type: "story", title: "Show HN: Tool &amp; Co – Build things", url: "https://example.com", score: 17, descendants: 10, time: 1796670972 },
      { id: 1, type: "story", title: "Show HN: Another", score: 0, descendants: 0 },
    ])
    expect(items.map(item => item.id)).toEqual(["2", "1"])
    expect(items[0]).toMatchObject({
      title: "Tool & Co",
      pubDate: 1796670972000,
      extra: { product: { description: "Build things", votes: 17, comments: 10 } },
    })
    expect(items[1]).toMatchObject({ url: "https://news.ycombinator.com/item?id=1", extra: { product: { votes: 0, comments: 0 } } })
  })
  it("omits unavailable stories and unsafe URLs without inventing missing metrics", () => {
    const items = parseShowHNItems([
      null,
      { id: 1, type: "story", title: "Deleted", deleted: true },
      { id: 2, type: "story", title: "Dead", dead: true },
      { id: 3, type: "comment", title: "Comment" },
      { id: 4, type: "story", title: "Unsafe", url: "javascript:alert(1)" },
      { id: 5, type: "story", title: "Show HN: Valid", score: -1, descendants: 1.5, time: Number.NaN },
    ])
    expect(items).toHaveLength(1)
    expect(items[0].extra?.product).toMatchObject({ votes: null, comments: null })
    expect(items[0].pubDate).toBeUndefined()
    expect(() => parseShowHNItems([null])).toThrow()
  })
  it("limits the displayed ranking to thirty products", () => {
    expect(parseShowHNItems(Array.from({ length: 40 }, (_, index) => ({ id: index + 1, type: "story", title: "Show HN: Product" })))).toHaveLength(30)
  })
})
