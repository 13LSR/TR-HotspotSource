import { describe, expect, it } from "vitest"
import { parseShowHN } from "./adapter"

function row(id: number, score: string, comments: string, title = "Show HN: Tool – Build things", date = "2026-12-07T09:06:16", url = "https://example.com/tool") {
  return `<tr class="athing submission" id="${id}"><td><span class="titleline"><a href="${url}">${title}</a></span></td></tr><tr><td class="subtext"><span class="score">${score}</span><span class="age" title="${date}"></span><a href="item?id=${id}">${comments}</a></td></tr>`
}

describe("show HN hot products", () => {
  it("preserves upstream order and separates title, description and discussion", () => {
    const items = parseShowHN(`<table>${row(2, "17 points", "10&nbsp;comments")}${row(1, "93 points", "1 comment")}</table>`)
    expect(items.map(item => item.id)).toEqual(["2", "1"])
    expect(items[0]).toMatchObject({
      title: "Tool",
      url: "https://example.com/tool",
      pubDate: Date.parse("2026-12-07T09:06:16Z"),
      extra: { product: { votes: 17, comments: 10, description: "Build things", discussionUrl: "https://news.ycombinator.com/item?id=2" } },
    })
  })
  it("distinguishes missing counts from real zero and accepts UTC epoch suffix", () => {
    const items = parseShowHN(`<table>${row(1, "0 points", "discuss", "Show HN: Full sentence title", "2026-12-07T09:06:16 12345", "item?id=1")}${row(2, "", "", "Show HN: Other", "bad-date")}</table>`)
    expect(items[0].extra?.product).toMatchObject({ votes: 0, comments: 0, description: undefined })
    expect(items[0].url).toBe("https://news.ycombinator.com/item?id=1")
    expect(items[0].pubDate).toBe(Date.parse("2026-12-07T09:06:16Z"))
    expect(items[1].extra?.product).toMatchObject({ votes: null, comments: null })
    expect(items[1].pubDate).toBeUndefined()
  })
  it("rejects a challenge page, empty content and unsafe product links", () => {
    expect(() => parseShowHN("<html>Challenge</html>")).toThrow()
    expect(() => parseShowHN(`<table>${row(1, "2 points", "discuss", "Show HN: Bad", "", "javascript:alert(1)")}</table>`)).toThrow()
  })
})
