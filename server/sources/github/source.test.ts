import { createFetch } from "ofetch"
import { afterEach, describe, expect, it, vi } from "vitest"
import source from "../github"

const fetch = vi.hoisted(() => vi.fn())
vi.mock("#/utils/fetch", () => ({ myFetch: fetch }))
afterEach(() => {
  vi.resetAllMocks()
  vi.useRealTimers()
})

const html = "<main><article class=\"Box-row\"><h2><a href=\"/org/repo\">repo</a></h2><span>1 star today</span></article></main>"

describe("gitHub source", () => {
  it("requests the explicit daily period once on success for both aliases", async () => {
    fetch.mockResolvedValue(html)
    expect(source.github).toBe(source["github-trending-today"])
    const items = await source["github-trending-today"]!()
    expect(items[0].extra?.github?.dailyStars).toBe(1)
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://github.com/trending?since=daily", { responseType: "text", timeout: 6000, retry: 0 })
  })

  it("recovers from a timed-out connection with a fresh abort signal", async () => {
    vi.useFakeTimers()
    const signals: AbortSignal[] = []
    const transport = vi.fn<typeof globalThis.fetch>(async (_url, options) => {
      const signal = options!.signal!
      signals.push(signal)
      if (signals.length === 1) {
        return new Promise<Response>((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true })
        })
      }
      signal.throwIfAborted()
      return new Response(html)
    })
    fetch.mockImplementation(createFetch({ fetch: transport }))
    const pending = source.github!()
    // Attach the assertion before advancing the clock to avoid unhandled rejections.
    const result = expect(pending).resolves.toMatchObject([{ title: "org/repo" }])
    await vi.advanceTimersByTimeAsync(6000)
    await result
    expect(transport).toHaveBeenCalledTimes(2)
    expect(signals[0].aborted).toBe(true)
    expect(signals[1].aborted).toBe(false)
    expect(signals[0]).not.toBe(signals[1])
  })

  it("propagates repeated network failures for the shared stale-cache fallback", async () => {
    fetch.mockRejectedValue(new Error("Unavailable"))
    await expect(source.github!()).rejects.toThrow("Unavailable")
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it("retries a temporary upstream error once", async () => {
    fetch.mockRejectedValueOnce(Object.assign(new Error("Unavailable"), { statusCode: 503 })).mockResolvedValueOnce(html)
    await expect(source.github!()).resolves.toHaveLength(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it("does not retry access denials or rate limits", async () => {
    for (const statusCode of [403, 429]) {
      fetch.mockClear().mockRejectedValue(Object.assign(new Error("Rejected"), { statusCode }))
      await expect(source.github!()).rejects.toThrow("Rejected")
      expect(fetch).toHaveBeenCalledTimes(1)
    }
  })

  it("does not retry an unrecognizable page", async () => {
    fetch.mockResolvedValue("<html>unexpected page</html>")
    await expect(source.github!()).rejects.toThrow("no recognizable repositories")
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
