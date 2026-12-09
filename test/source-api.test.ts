import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { H3Event } from "h3"
import type { NewsItem, SourceID } from "@shared/types"
import { OPENROUTER_DAY } from "@shared/openrouter"
import handler from "../server/api/s/index"

const mocks = vi.hoisted(() => ({
  query: { id: "openrouter-latest", latest: "true" },
  get: vi.fn(),
  set: vi.fn(),
  fetch: vi.fn(),
}))
vi.mock("h3", async importOriginal => ({
  ...await importOriginal<typeof import("h3")>(),
  getQuery: () => mocks.query,
}))
vi.mock("#/getters", () => ({ getters: {
  "openrouter-latest": mocks.fetch,
  "openrouter-ranking": mocks.fetch,
  "github-trending-today": mocks.fetch,
  "community": mocks.fetch,
} }))
vi.mock("#/database/cache", () => ({ getCacheTable: async () => ({ get: mocks.get, set: mocks.set }) }))

const now = 1_800_000_000_000
const items: NewsItem[] = Array.from({ length: 40 }, (_, index) => ({ id: index, title: String(index), url: "https://example.com" }))
const event = { context: { disabledLogin: true } } as unknown as H3Event

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(now)
  vi.resetAllMocks()
  mocks.query.id = "openrouter-latest"
  mocks.fetch.mockResolvedValue(items)
})
afterEach(() => vi.useRealTimers())

describe("source API cache policy", () => {
  it.each<[SourceID, number]>([
    ["openrouter-latest", 40],
    ["openrouter-ranking", 20],
    ["github-trending-today", 30],
  ])("respects the item limit for %s", async (id, count) => {
    mocks.query.id = id
    const result = await handler(event)
    expect(result.items).toHaveLength(count)
    expect(mocks.set).toHaveBeenCalledWith(id, items.slice(0, count), now)
  })

  it("caches a valid empty new-model result", async () => {
    mocks.fetch.mockResolvedValue([])
    expect((await handler(event)).items).toEqual([])
    expect(mocks.set).toHaveBeenCalledWith("openrouter-latest", [], now)
  })

  it("keeps ordinary sources' empty-result behavior", async () => {
    mocks.query.id = "github-trending-today"
    mocks.fetch.mockResolvedValue([])
    await handler(event)
    expect(mocks.set).not.toHaveBeenCalled()
  })

  it("reuses an empty cache within the source interval with its original timestamp", async () => {
    mocks.get.mockResolvedValue({ items: [], updated: now - 1000 })
    expect(await handler(event)).toMatchObject({ items: [], updatedTime: now - 1000, status: "success" })
    expect(mocks.fetch).not.toHaveBeenCalled()
    expect(mocks.set).not.toHaveBeenCalled()
  })

  it("does not refresh the daily ranking early even for latest=true", async () => {
    mocks.query.id = "openrouter-ranking"
    mocks.get.mockResolvedValue({ items, updated: now - OPENROUTER_DAY + 1 })
    expect((await handler(event)).updatedTime).toBe(now - OPENROUTER_DAY + 1)
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("refreshes once the daily interval expires", async () => {
    mocks.query.id = "openrouter-ranking"
    mocks.get.mockResolvedValue({ items, updated: now - OPENROUTER_DAY })
    await handler(event)
    expect(mocks.fetch).toHaveBeenCalledOnce()
  })

  it("preserves the last snapshot and timestamp when upstream fails", async () => {
    mocks.get.mockResolvedValue({ items, updated: now - OPENROUTER_DAY })
    mocks.fetch.mockRejectedValue(new Error("upstream unavailable"))
    expect(await handler(event)).toMatchObject({ items, updatedTime: now - OPENROUTER_DAY, status: "cache" })
    expect(mocks.set).not.toHaveBeenCalled()
  })
})

describe("community API integration", () => {
  it("checks managed job state even with recent cached content and does not advance its timestamp", async () => {
    mocks.query.id = "community"
    mocks.get.mockResolvedValue({ items, updated: now - 1000 })
    mocks.fetch.mockResolvedValue({ items, updatedTime: now - 1000, info: { community: { message: "running", retryAfterMs: 30000 } } })
    const result = await handler(event)
    expect(mocks.fetch).toHaveBeenCalledOnce()
    expect(result.updatedTime).toBe(now - 1000)
    expect(result.info.community.retryAfterMs).toBe(30000)
    expect(mocks.set).not.toHaveBeenCalled()
  })
  it("caches a successful empty managed snapshot with its real timestamp", async () => {
    mocks.query.id = "community"
    mocks.fetch.mockResolvedValue({ items: [], updatedTime: now - 1000 })
    await handler(event)
    expect(mocks.set).toHaveBeenCalledWith("community", [], now - 1000)
  })
  it("does not mark an unconfigured source as freshly updated", async () => {
    mocks.query.id = "community"
    mocks.fetch.mockResolvedValue({ items: [], updatedTime: 0 })
    expect((await handler(event)).updatedTime).toBe(0)
    expect(mocks.set).not.toHaveBeenCalled()
  })
})
