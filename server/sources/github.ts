import type { FetchError } from "ofetch"
import { parseGithubTrending } from "./github/adapter"

function fetchTrendingPage() {
  // Each attempt gets its own timeout signal; retrying an aborted signal fails immediately.
  // Two 6s attempts leave room inside the browser's 15s API timeout.
  return myFetch<string, "text">("https://github.com/trending?since=daily", {
    responseType: "text",
    timeout: 6000,
    retry: 0,
  })
}

const trending = defineSource(async () => {
  const html = await fetchTrendingPage().catch((error: FetchError) => {
    const status = error.statusCode
    if (status && status !== 408 && status < 500) throw error
    return fetchTrendingPage()
  })
  return parseGithubTrending(html)
})

export default defineSource({
  "github": trending,
  "github-trending-today": trending,
})
