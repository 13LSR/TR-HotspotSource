import process from "node:process"

export interface TranslationConfig {
  enabled: boolean
  baseURL: string
  apiKey: string
  model: string
  version: string
  dailyRequests: number
  dailyCharacters: number
  batchSize: number
  timeoutMs: number
  retryMs: number
}

export function translationConfig(env: Record<string, string | undefined> = process.env): TranslationConfig {
  const integer = (key: string, fallback: number, max: number) => {
    const value = Number(env[key])
    return env[key]?.trim() && Number.isInteger(value) && value >= 0 ? Math.min(value, max) : fallback
  }
  return {
    enabled: env.TRANSLATION_ENABLED === "true",
    baseURL: (env.TRANSLATION_BASE_URL || "https://index-translate.bilibili.com/v1").replace(/\/$/, ""),
    apiKey: env.TRANSLATION_API_KEY || "empty",
    model: env.TRANSLATION_MODEL || "index-mt-9b",
    version: env.TRANSLATION_VERSION || "zh-CN-v1",
    dailyRequests: integer("TRANSLATION_DAILY_REQUESTS", 200, 2000),
    dailyCharacters: integer("TRANSLATION_DAILY_CHARACTERS", 100000, 1000000),
    batchSize: Math.max(1, integer("TRANSLATION_BATCH_SIZE", 4, 4)),
    timeoutMs: 8000,
    retryMs: 15 * 60 * 1000,
  }
}
