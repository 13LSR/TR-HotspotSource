import type { NewsItem, OpenRouterRanking } from "./types"

export const OPENROUTER_DAY = 24 * 60 * 60 * 1000
export const OPENROUTER_RECENT_WINDOW = 3 * OPENROUTER_DAY

const providerNames: Record<string, string> = {
  "openai": "OpenAI",
  "anthropic": "Anthropic",
  "google": "Google",
  "meta-llama": "Meta",
  "meta": "Meta",
  "deepseek": "DeepSeek",
  "qwen": "Qwen",
  "mistralai": "Mistral AI",
  "x-ai": "xAI",
  "z-ai": "Z.ai",
  "moonshotai": "Moonshot AI",
  "nvidia": "NVIDIA",
  "amazon": "Amazon",
  "tencent": "Tencent",
  "baidu": "Baidu",
  "bytedance-seed": "ByteDance",
  "minimax": "MiniMax",
}

export function openRouterProvider(slug: string) {
  const namespace = slug.split("/")[0].replace(/^~/, "")
  return providerNames[namespace] ?? namespace
}

export function aggregateOpenRouterProviders(items: NewsItem[]) {
  const groups = new Map<string, { name: string, tokens: number, models: number, share: number }>()
  let total = 0
  for (const item of items) {
    const data = item.extra?.openrouter
    if (data?.kind !== "ranking") continue
    const group = groups.get(data.provider) ?? { name: data.provider, tokens: 0, models: 0, share: 0 }
    group.tokens += data.tokens
    group.models++
    total += data.tokens
    groups.set(data.provider, group)
  }
  return [...groups.values()].map(group => ({ ...group, share: total ? group.tokens / total : 0 })).sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name))
}

export function formatOpenRouterPrice(price: number | null) {
  if (price === null) return "未提供 / 动态定价"
  if (price === 0) return "免费"
  // Preserve very small, nonzero prices instead of displaying a misleading $0.
  return `$${Number(price.toPrecision(6))}`
}

export function formatOpenRouterRankChange(change: OpenRouterRanking["rankChange"]) {
  if (change === null) return "暂无对比"
  if (change === "new") return "新入榜"
  if (change === 0) return "持平"
  return change > 0 ? `↑ ${change}` : `↓ ${Math.abs(change)}`
}
