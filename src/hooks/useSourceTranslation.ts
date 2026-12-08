import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAtom } from "jotai"
import { atomWithStorage } from "jotai/utils"
import { useEffect, useMemo, useState } from "react"
import type { NewsItem } from "@shared/types"
import type { TranslationResponse, TranslationSource } from "@shared/translation"
import { applyTranslations, translationTexts } from "@shared/translation"
import { myFetch } from "~/utils"

const originalAtom = atomWithStorage("show-original-sources", false)

export function useSourceTranslation(source: TranslationSource, items: NewsItem[]) {
  const [original, setOriginal] = useAtom(originalAtom)
  // Wait for storage hydration before allowing a request (especially for original-mode visitors).
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const queryClient = useQueryClient()
  const identity = JSON.stringify(translationTexts(source, items))
  const query = useQuery({
    queryKey: ["translation", source, identity],
    enabled: mounted && !original && identity !== "[]",
    queryFn: ({ signal }) => myFetch<TranslationResponse>("/translate", {
      method: "POST",
      body: { source },
      signal,
    }),
    retry: false,
    staleTime: 60000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchIntervalInBackground: false,
    // At most ~5 minutes of polling for a mounted query; no endless requests on an outage.
    refetchInterval: q => !original && q.state.data?.status === "pending" && q.state.dataUpdateCount < 20
      ? q.state.data.retryAfterMs || 15000
      : false,
  })
  const translatedItems = useMemo(
    () => original || !query.data ? items : applyTranslations(source, items, query.data.translations),
    [source, items, original, query.data],
  )
  const pollLimitReached = (queryClient.getQueryState(["translation", source, identity])?.dataUpdateCount || 0) >= 20
  const status = identity === "[]" ? "ready" : query.isError || (pollLimitReached && query.data?.status === "pending") ? "unavailable" : query.data?.status
  return { items: translatedItems, original, toggleOriginal: () => setOriginal(value => !value), status }
}
