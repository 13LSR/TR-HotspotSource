import { describe, expect, it } from "vitest"
import { OPENROUTER_DAY, aggregateOpenRouterProviders, formatOpenRouterPrice, formatOpenRouterRankChange } from "@shared/openrouter"
import { buildLatest, buildRanking, pricePerMillion } from "./adapter"

const now = Date.UTC(2026, 11, 8)
function model(id: string, created = now / 1000) {
  return { id, canonical_slug: id, name: id.toUpperCase(), created, pricing: { prompt: "0.000001", completion: "0.000002" } }
}
function row(id: string, tokens: number, variant = "standard") {
  return { model_permaslug: id, variant, rankingMetricValue: tokens, change: 999 }
}
const catalog = { data: [model("openai/a"), model("google/b"), model("openai/c")] }
function ranking(data: ReturnType<typeof row>[], previous?: Parameters<typeof buildRanking>[3]) {
  return buildRanking({ data }, catalog, now, previous)
}

describe("openRouter daily ranking", () => {
  it("sorts unsorted usage, merges variants and keeps the full-ranking share denominator", () => {
    const rows = Array.from({ length: 25 }, (_, i) => row(`openai/model-${i}`, i + 1))
    rows.push(row("openai/model-0", 100, "free"))
    const items = ranking(rows)
    expect(items).toHaveLength(20)
    expect(items[0].id).toBe("openai/model-0")
    expect(items[0].extra?.openrouter).toMatchObject({ tokens: 101, rank: 1, share: 101 / 425, rankChange: null })
    expect(items[items.length - 1]?.id).toBe("openai/model-6")
    expect(items[0].url).toContain("models?q=")
  })

  it("aggregates developers using only top-20 usage as denominator", () => {
    const items = ranking([row("google/b", 60), row("openai/a", 30), row("openai/c", 10)])
    expect(aggregateOpenRouterProviders(items)).toEqual([
      { name: "Google", tokens: 60, models: 1, share: 0.6 },
      { name: "OpenAI", tokens: 40, models: 2, share: 0.4 },
    ])
  })

  it("compares daily positions rather than upstream usage growth", () => {
    const items = ranking([row("google/b", 60), row("openai/a", 30)])
    const previous = { updated: now - OPENROUTER_DAY, items }
    const next = ranking([row("openai/a", 80), row("google/b", 40), row("openai/c", 10)], previous)
    expect(next.map(item => item.extra?.openrouter)).toMatchObject([
      { rankChange: 1, comparedAt: previous.updated },
      { rankChange: -1 },
      { rankChange: "new" },
    ])
    expect(ranking([row("google/b", 70), row("openai/a", 30)], previous)[0].extra?.openrouter).toMatchObject({ rankChange: 0 })
  })

  it.each([OPENROUTER_DAY - 1, 2 * OPENROUTER_DAY + 1, -1])("does not invent a daily comparison for snapshot age %s", (age) => {
    const items = ranking([row("openai/a", 1)])
    expect(ranking([row("openai/a", 2)], { updated: now - age, items })[0].extra?.openrouter)
      .toMatchObject({ rankChange: null, comparedAt: null })
  })

  it("prefers a catalog name and direct model link", () => {
    expect(ranking([row("openai/a", 2)])[0]).toMatchObject({ title: "OPENAI/A", url: "https://openrouter.ai/openai/a" })
  })

  it.each([
    { data: [] },
    { data: [row("openai/a", -1)] },
    { data: [row("openai/a", 0)] },
    { data: [row("openai/a", 1), row("openai/a", 2)] },
    { data: [row("openai/a", Number.MAX_SAFE_INTEGER + 1)] },
    { data: [row("invalid", 10)] },
    {},
  ])("rejects malformed upstream results to allow cache fallback", (payload) => {
    expect(() => buildRanking(payload, catalog, now)).toThrow()
  })
})

describe("openRouter newly listed models", () => {
  it("uses listing timestamps, includes the 72h boundary and excludes future records", () => {
    const data = [model("openai/old", (now - 3 * OPENROUTER_DAY - 1000) / 1000), model("openai/boundary", (now - 3 * OPENROUTER_DAY) / 1000), model("google/new"), model("google/future", now / 1000 + 1), model("google/new")]
    const items = buildLatest({ data }, now)
    expect(items.map(item => item.id)).toEqual(["google/new", "openai/boundary"])
    expect(items[0].extra?.openrouter).toMatchObject({ createdAt: now, inputPrice: 1, outputPrice: 2 })
  })

  it("accepts live catalog aliases and resolves their developer", () => {
    expect(buildLatest({ data: [model("~google/gemini-flash-latest")] }, now)[0].extra?.openrouter)
      .toMatchObject({ provider: "Google" })
    expect(buildRanking({ data: [row("google/b", 100)] }, { data: [model("~google/gemini-flash-latest"), model("google/b")] }, now)).toHaveLength(1)
  })

  it("preserves more than 30 recent models", () => {
    expect(buildLatest({ data: Array.from({ length: 40 }, (_, i) => model(`google/m${i}`)) }, now)).toHaveLength(40)
  })

  it("allows no recent launches but rejects an invalid or empty catalog", () => {
    expect(buildLatest({ data: [model("openai/old", 1)] }, now)).toEqual([])
    expect(() => buildLatest({ data: [] }, now)).toThrow()
    expect(() => buildLatest({ data: [{ id: "openai/a" }] }, now)).toThrow()
  })

  it.each([null, undefined, "", " ", "-1", -1, Infinity, "bad"])("does not present unknown price %s as free", (price) => {
    expect(pricePerMillion(price)).toBeNull()
  })
  it("distinguishes free, paid and tiny nonzero prices", () => {
    expect(pricePerMillion("0")).toBe(0)
    expect(formatOpenRouterPrice(0)).toBe("免费")
    expect(formatOpenRouterPrice(null)).toBe("未提供 / 动态定价")
    expect(formatOpenRouterPrice(pricePerMillion("0.00000000001"))).toBe("$0.00001")
    expect(formatOpenRouterRankChange("new")).toBe("新入榜")
  })
})
