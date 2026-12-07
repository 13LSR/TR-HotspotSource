import { OPENROUTER_DAY } from "@shared/openrouter"
import { getCacheTable } from "../../database/cache"
import { myFetch } from "../../utils/fetch"
import { defineSource } from "../../utils/source"
import { buildLatest, buildRanking } from "./adapter"

const modelsURL = "https://openrouter.ai/api/v1/models"
const rankingsURL = "https://openrouter.ai/api/frontend/v1/public/stats/rankings/models"
const requestOptions = { timeout: 10000, retry: 1 } as const

export default defineSource({
  "openrouter-ranking": async () => {
    const cache = await getCacheTable()
    const previous = await cache?.get("openrouter-ranking")
    const now = Date.now()
    if (previous?.items.length && now - previous.updated < OPENROUTER_DAY) return previous.items
    const [rankings, models] = await Promise.all([
      myFetch(rankingsURL, { ...requestOptions, query: { view: "day", metric: "tokens_excl_byok" } }),
      myFetch(modelsURL, requestOptions),
    ])
    return buildRanking(rankings, models, now, previous)
  },
  "openrouter-latest": async () => buildLatest(await myFetch(modelsURL, requestOptions), Date.now()),
})
