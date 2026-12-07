import * as cheerio from "cheerio"
import type { NewsItem } from "@shared/types"

function parseCount(text: string): number | null {
  const value = text.trim()
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) return null
  const count = Number(value.replace(/,/g, ""))
  return Number.isSafeInteger(count) ? count : null
}

export function parseGithubTrending(html: string): NewsItem[] {
  const $ = cheerio.load(html)
  const items: NewsItem[] = []
  const seen = new Set<string>()
  $("main article.Box-row").each((_, element) => {
    const row = $(element)
    const path = row.find("h2 a").first().attr("href")
    const match = path?.match(/^\/([a-z\d-]+)\/([\w.-]+)$/i)
    if (!match || seen.has(path!)) return
    const [, owner, name] = match
    const stars = parseCount(row.find("a[href$=\"/stargazers\"]").first().text())
    // Match the period explicitly; weekly/monthly gains must never become daily gains.
    const dailyText = row.find("span").toArray().map(span => $(span).text().replace(/\s+/g, " ").trim()).find(text => /^[\d,]+ stars? today$/i.test(text))
    const dailyStars = dailyText ? parseCount(dailyText.replace(/ stars? today$/i, "")) : null
    const description = row.children("p").text().replace(/\s+/g, " ").trim()
    seen.add(path!)
    items.push({
      id: path!,
      title: `${owner}/${name}`,
      url: `https://github.com${path}`,
      extra: {
        hover: description || undefined,
        info: stars === null ? undefined : `✰ ${stars.toLocaleString("en-US")}`,
        github: {
          owner,
          name,
          // A contributor shown in “Built by” need not be the repository owner.
          avatar: `https://github.com/${owner}.png?size=64`,
          stars,
          dailyStars,
        },
      },
    })
  })
  if (!items.length) throw new Error("GitHub Trending returned no recognizable repositories")
  return items
}
