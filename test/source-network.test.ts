import { beforeEach, describe, expect, it, vi } from "vitest"
import aihot from "../server/sources/aihot"
import v2ex from "../server/sources/v2ex"

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock("#/utils/fetch", () => ({ myFetch: mocks.fetch }))

beforeEach(() => vi.resetAllMocks())

function article(id: string, date = "2026-12-08T08:00:00Z") {
  return {
    id,
    title: `Topic ${id}`,
    url: `https://www.v2ex.com/t/${id}`,
    date_published: date,
  }
}

describe("rss compression", () => {
  it("requests compressed RSS accepted by AIHOT and keeps article fields", async () => {
    mocks.fetch.mockImplementation(async (_url, options) => {
      if (options?.headers?.["Accept-Encoding"] !== "gzip") throw new Error("406 compression_required")
      return "<rss><channel><title>AIHOT</title><item><title>News</title><link>https://aihot.news/news/1</link><pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>"
    })
    expect(await aihot()).toEqual([{
      id: "https://aihot.news/news/1",
      title: "News",
      url: "https://aihot.news/news/1",
      pubDate: "Tue, 08 Dec 2026 08:00:00 GMT",
    }])
  })
})

describe("v2ex independent feeds", () => {
  it("keeps available nodes when one node times out", async () => {
    mocks.fetch.mockImplementation(async (url) => {
      if (url.endsWith("/create.json")) throw new Error("TimeoutError")
      return { items: [article(url.includes("ideas") ? "1" : url.includes("programmer") ? "2" : "3")] }
    })
    expect(await v2ex.v2ex!()).toHaveLength(3)
  })

  it("deduplicates topics and sorts them by latest modification", async () => {
    mocks.fetch.mockResolvedValueOnce({ items: [article("1")] })
      .mockResolvedValueOnce({ items: [{ ...article("1"), date_modified: "2026-12-08T10:00:00Z" }] })
      .mockResolvedValueOnce({ items: [article("2", "2026-12-08T09:00:00Z")] })
      .mockResolvedValueOnce({ items: [] })
    const items = await v2ex.v2ex!()
    expect(items.map(item => item.id)).toEqual(["1", "2"])
    expect(items[0].extra?.date).toBe("2026-12-08T10:00:00Z")
  })

  it("treats a malformed feed as one failed node", async () => {
    mocks.fetch.mockResolvedValueOnce({ error: "unavailable" })
      .mockResolvedValue({ items: [article("1")] })
    expect(await v2ex.v2ex!()).toHaveLength(1)
  })

  it("throws when all nodes fail so the API can retain its previous cache", async () => {
    mocks.fetch.mockRejectedValue(new Error("TimeoutError"))
    await expect(v2ex.v2ex!()).rejects.toThrow()
  })

  it("does not replace a previous snapshot with four empty feeds", async () => {
    mocks.fetch.mockResolvedValue({ items: [] })
    await expect(v2ex.v2ex!()).rejects.toThrow()
  })

  it("keeps the legacy source alias", () => {
    expect(v2ex.v2ex).toBe(v2ex["v2ex-share"])
  })
})
