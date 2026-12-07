import { afterEach, describe, expect, it, vi } from "vitest"
import source from "../showhn"

const fetch = vi.hoisted(() => vi.fn())
vi.mock("#/utils/fetch", () => ({ myFetch: fetch }))
afterEach(() => vi.resetAllMocks())

describe("show HN upstream recovery", () => {
  it("falls back to official API, deduplicates and bounds item requests", async () => {
    fetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/show")) throw new Error("Timeout")
      if (url.endsWith("showstories.json")) return [1, 1, ...Array.from({ length: 40 }, (_, index) => index + 2)]
      const id = Number(/item\/(\d+)/.exec(url)?.[1])
      return { id, type: "story", title: `Show HN: Product ${id}`, score: id, descendants: 0 }
    })
    const items = await source()
    expect(items).toHaveLength(30)
    expect(items[0].id).toBe("1")
    expect(items[29].id).toBe("30")
    expect(fetch).toHaveBeenCalledTimes(32)
  })
  it("propagates upstream failure so the cache handler can retain old data", async () => {
    fetch.mockRejectedValue(new Error("Unavailable"))
    await expect(source()).rejects.toThrow("Unavailable")
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
