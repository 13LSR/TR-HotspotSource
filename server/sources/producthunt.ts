import process from "node:process"
import dayjs from "dayjs/esm"
import timezonePlugin from "dayjs/esm/plugin/timezone"
import utcPlugin from "dayjs/esm/plugin/utc"
import { parseProductHuntAPI, parseProductHuntFeed } from "./producthunt/adapter"
import type { ProductHuntResponse } from "./producthunt/adapter"

dayjs.extend(utcPlugin)
dayjs.extend(timezonePlugin)

async function feed() {
  return parseProductHuntFeed(await myFetch<string, "text">("https://www.producthunt.com/feed", { responseType: "text", retry: 1 }))
}

export default defineSource(async () => {
  const apiToken = process.env.PRODUCTHUNT_API_TOKEN
  if (!apiToken) return feed()

  const postedAfter = dayjs().tz("America/Los_Angeles").startOf("day").toISOString()
  const query = `
    query($postedAfter: DateTime!) {
      posts(first: 30, order: RANKING, postedAfter: $postedAfter) {
        edges {
          node {
            id
            name
            tagline
            votesCount
            commentsCount
            createdAt
            url
          }
        }
      }
    }
  `

  try {
    const response = await myFetch<ProductHuntResponse>("https://api.producthunt.com/v2/api/graphql", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiToken}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({ query, variables: { postedAfter } }),
    })

    return parseProductHuntAPI(response)
  } catch {
    return feed()
  }
})
