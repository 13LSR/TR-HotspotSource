import { parseGithubTrending } from "./github/adapter"

const trending = defineSource(async () => {
  const html = await myFetch<string, "text">("https://github.com/trending?since=daily", {
    responseType: "text",
    timeout: 10000,
    retry: 0,
  })
  return parseGithubTrending(html)
})

export default defineSource({
  "github": trending,
  "github-trending-today": trending,
})
