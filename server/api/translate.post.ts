import process from "node:process"
import { createError, defineEventHandler, getHeader, getRequestURL, readBody, setHeader } from "h3"
import { isTranslationSource } from "@shared/translation"
import type { TranslationResponse } from "@shared/translation"
import { getCacheTable } from "#/database/cache"
import { translationConfig } from "#/translation/config"
import { TranslationStore } from "#/translation/store"
import { translateSource } from "#/translation/service"

export default defineEventHandler(async (event): Promise<TranslationResponse> => {
  setHeader(event, "Cache-Control", "no-store")
  // This endpoint can translate only our cached lists, never arbitrary submitted text.
  const origin = getHeader(event, "origin")
  if (origin && origin !== getRequestURL(event).origin)
    throw createError({ statusCode: 403, message: "Cross-origin translation is not allowed" })
  const body = await readBody(event)
  if (!isTranslationSource(body?.source))
    throw createError({ statusCode: 400, message: "Unsupported translation source" })
  const config = translationConfig()
  if (!config.enabled) return { translations: [], status: "disabled" }
  try {
    const cache = await getCacheTable()
    if (!cache) return { translations: [], status: "unavailable" }
    const sourceId = body.source === "github" ? "github-trending-today" : body.source
    const source = await cache.get(sourceId)
    // A source refresh may still be committing its cache via waitUntil.
    if (!source) return { translations: [], status: "pending", retryAfterMs: 15000 }
    const store = new TranslationStore(useDatabase())
    if (process.env.INIT_TABLE !== "false") await store.init()
    return await translateSource(body.source, source.items, {
      store,
      config,
      schedule: work => event.context.waitUntil ? event.context.waitUntil(work) : void work,
      onError: () => logger.warn("Translation deferred; keeping original text"),
    })
  } catch {
    logger.warn("Translation cache unavailable; keeping original text")
    return { translations: [], status: "unavailable" }
  }
})
