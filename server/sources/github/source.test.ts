import { afterEach, describe, expect, it, vi } from "vitest"
import source from "../github"

const fetch = vi.hoisted(() => vi.fn())
vi.mock("#/utils/fetch", () => ({ myFetch: fetch }))
afterEach(() => vi.resetAllMocks())

describe("gitHub source", () => {
  it("requests the explicit daily period once for each supported source alias", async () => {
    fetch.mockResolvedValue("<main><article class=\"Box-row\"><h2><a href=\"/org/repo\">repo</a></h2><span>1 star today</span></article></main>")
    expect(source.github).toBe(source["github-trending-today"])
    const items = await source["github-trending-today"]!()
    expect(items[0].extra?.github?.dailyStars).toBe(1)
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://github.com/trending?since=daily", { responseType: "text", timeout: 10000, retry: 0 })
  })
  it("propagates network failures for the shared stale-cache fallback", async () => {
    fetch.mockRejectedValue(new Error("Unavailable"))
    await expect(source.github!()).rejects.toThrow("Unavailable")
  })
})
