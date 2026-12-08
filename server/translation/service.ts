import type { NewsItem } from "@shared/types"
import type { TranslationResponse, TranslationSource } from "@shared/translation"
import { translationTexts } from "@shared/translation"
import type { TranslationConfig } from "./config"
import { translateText, translationKey } from "./provider"
import type { TranslationStore } from "./store"

interface Dependencies {
  store: TranslationStore
  config: TranslationConfig
  schedule: (work: Promise<void>) => void
  translate?: typeof translateText
  now?: () => number
  onError?: () => void
}

/** Respond with cache only. Network translation is always owned by the background scheduler. */
export async function translateSource(source: TranslationSource, items: NewsItem[], deps: Dependencies): Promise<TranslationResponse> {
  const { store, config, schedule, translate = translateText, now = Date.now, onError = () => {} } = deps
  if (!config.enabled) return { translations: [], status: "disabled" }
  const fields = await Promise.all(translationTexts(source, items).map(async text => ({
    ...text,
    key: await translationKey(text.original, config),
  })))
  const keys = [...new Set(fields.map(field => field.key))]
  const rows = await store.read(keys)
  const translations = fields.flatMap(({ key, ...field }) => {
    const translated = rows.get(key)?.translated
    return translated ? [{ ...field, translated }] : []
  })
  const missing = [...new Map(fields.filter(field => !rows.get(field.key)?.translated).map(field => [field.key, field])).values()]
  if (!missing.length) return { translations, status: "ready" }
  const timestamp = now()
  const due = missing.filter(({ key }) => {
    const row = rows.get(key)
    return !row || (row.lease_until <= timestamp && row.retry_at <= timestamp)
  })
  if (!due.length) {
    const waiting = missing.some(({ key }) => (rows.get(key)?.lease_until || 0) > timestamp)
    return { translations, status: waiting ? "pending" : "backoff", retryAfterMs: waiting ? 15000 : undefined }
  }
  const day = new Date(timestamp).toISOString().slice(0, 10)
  const budget = await store.budget(day)
  let remainingCharacters = config.dailyCharacters - budget.characters
  const availableRequests = config.dailyRequests - budget.requests
  const batch = due.filter(({ original }) => {
    if (original.length > remainingCharacters) return false
    remainingCharacters -= original.length
    return true
  }).slice(0, Math.max(0, Math.min(availableRequests, config.batchSize)))
  if (!batch.length) return { translations, status: "budget" }
  const owner = crypto.randomUUID()
  if (await store.acquire(owner, timestamp)) {
    const work = async () => {
      try {
        const reserved = await store.reserve(day, batch.length, batch.reduce((sum, field) => sum + field.original.length, 0), config.dailyRequests, config.dailyCharacters)
        if (!reserved) return
        await Promise.all(batch.map(async ({ key, original }) => {
          if (!await store.claim(key, owner, now())) return
          try {
            const translated = await translate(original, config)
            await store.complete(key, owner, translated, now())
          } catch {
            const attempts = rows.get(key)?.attempts || 0
            const delay = Math.min(config.retryMs * 2 ** Math.min(attempts, 7), 86400000)
            await store.fail(key, owner, now() + delay, now())
            onError()
          }
        }))
        await store.prune(now())
      } finally {
        await store.release(owner)
      }
    }
    // Catch failures here as well as per text: a database outage must never create unhandled work.
    schedule(work().catch(onError))
  }
  return { translations, status: "pending", retryAfterMs: 15000 }
}
