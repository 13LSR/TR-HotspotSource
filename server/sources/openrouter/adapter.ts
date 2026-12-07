import type { NewsItem } from "@shared/types"
import { OPENROUTER_DAY, OPENROUTER_RECENT_WINDOW, openRouterProvider } from "@shared/openrouter"

type Row = Record<string, unknown>
interface Model {
  id: string
  canonicalSlug: string
  name: string
  created: number
  pricing: Row
}
export interface RankingSnapshot {
  updated: number
  items: NewsItem[]
}

function isRow(value: unknown): value is Row {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function dataRows(payload: unknown): Row[] {
  if (!isRow(payload) || !Array.isArray(payload.data) || !payload.data.length || !payload.data.every(isRow)) {
    throw new Error("OpenRouter returned an invalid or empty dataset")
  }
  return payload.data
}

function slug(value: unknown): value is string {
  return typeof value === "string" && /^~?[\w.-]+\/[\w.:/-]+$/.test(value)
}

export function parseModels(payload: unknown): Model[] {
  return dataRows(payload).map((row) => {
    if (!slug(row.id) || typeof row.name !== "string" || !row.name.trim()
      || typeof row.created !== "number" || !Number.isSafeInteger(row.created) || row.created <= 0) {
      throw new Error("OpenRouter returned an invalid model")
    }
    return {
      id: row.id,
      canonicalSlug: slug(row.canonical_slug) ? row.canonical_slug : row.id,
      name: row.name,
      created: row.created,
      pricing: isRow(row.pricing) ? row.pricing : {},
    }
  })
}

export function pricePerMillion(value: unknown): number | null {
  if ((typeof value !== "string" && typeof value !== "number") || (typeof value === "string" && !value.trim())) return null
  const price = Number(value) * 1_000_000
  return Number.isFinite(price) && price >= 0 ? price : null
}

export function buildLatest(payload: unknown, now: number): NewsItem[] {
  const seen = new Set<string>()
  return parseModels(payload)
    .filter((model) => {
      const created = model.created * 1000
      if (created < now - OPENROUTER_RECENT_WINDOW || created > now || seen.has(model.id)) return false
      seen.add(model.id)
      return true
    })
    .sort((a, b) => b.created - a.created || a.id.localeCompare(b.id))
    .map(model => ({
      id: model.id,
      title: model.name,
      url: `https://openrouter.ai/${model.id}`,
      pubDate: model.created * 1000,
      extra: {
        openrouter: {
          kind: "latest",
          provider: openRouterProvider(model.id),
          createdAt: model.created * 1000,
          inputPrice: pricePerMillion(model.pricing.prompt),
          outputPrice: pricePerMillion(model.pricing.completion),
        },
      },
    }))
}

export function buildRanking(payload: unknown, catalog: unknown, now: number, previous?: RankingSnapshot): NewsItem[] {
  const models = parseModels(catalog)
  const catalogBySlug = new Map<string, Model>()
  for (const model of models) {
    // Prefer the normal listing over a :free/:extended variant for its title and link.
    if (!catalogBySlug.has(model.canonicalSlug) || !model.id.includes(":")) catalogBySlug.set(model.canonicalSlug, model)
  }
  const totals = new Map<string, number>()
  const variants = new Set<string>()
  for (const row of dataRows(payload)) {
    if (!slug(row.model_permaslug) || typeof row.variant !== "string"
      || typeof row.rankingMetricValue !== "number" || !Number.isSafeInteger(row.rankingMetricValue) || row.rankingMetricValue < 0) {
      throw new Error("OpenRouter returned invalid token rankings")
    }
    const key = `${row.model_permaslug}:${row.variant}`
    if (variants.has(key)) throw new Error("OpenRouter returned duplicate ranking variants")
    variants.add(key)
    totals.set(row.model_permaslug, (totals.get(row.model_permaslug) ?? 0) + row.rankingMetricValue)
  }
  const total = [...totals.values()].reduce((a, b) => a + b, 0)
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error("OpenRouter returned no usable token usage")
  const sorted = [...totals].filter(([, tokens]) => tokens > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20)

  // Compare adjacent daily snapshots only. First run, corrupt cache or a long gap is unknown.
  const age = previous ? now - previous.updated : 0
  const comparable = previous && age >= OPENROUTER_DAY && age <= 2 * OPENROUTER_DAY
    && previous.items.length > 0 && previous.items.every(item => item.extra?.openrouter?.kind === "ranking")
  const previousRanks = new Map(comparable ? previous.items.map((item, index) => [String(item.id), index + 1]) : [])

  return sorted.map(([id, tokens], index) => {
    const model = catalogBySlug.get(id)
    const oldRank = previousRanks.get(id)
    return {
      id,
      title: model?.name ?? id,
      url: model ? `https://openrouter.ai/${model.id}` : `https://openrouter.ai/models?q=${encodeURIComponent(id)}`,
      extra: {
        openrouter: {
          kind: "ranking",
          provider: openRouterProvider(id),
          tokens,
          share: tokens / total,
          rank: index + 1,
          rankChange: comparable ? oldRank === undefined ? "new" : oldRank - index - 1 : null,
          snapshotAt: now,
          comparedAt: comparable ? previous.updated : null,
        },
      },
    }
  })
}
