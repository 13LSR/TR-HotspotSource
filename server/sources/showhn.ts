import { parseShowHN, parseShowHNItems } from "./showhn/adapter"
import type { ShowHNItem } from "./showhn/adapter"

export default defineSource(async () => {
  try {
    const html = await myFetch<string, "text">("https://news.ycombinator.com/show", { responseType: "text", retry: 0, timeout: 3000 })
    return parseShowHN(html)
  } catch {
    // Bound fallback requests and concurrency for the Cloudflare Free runtime.
    const base = "https://hacker-news.firebaseio.com/v0"
    const ids = await myFetch<number[]>(`${base}/showstories.json`, { retry: 0 })
    const selected = [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 30)
    const items: (ShowHNItem | null)[] = []
    for (let index = 0; index < selected.length; index += 5) {
      items.push(...await Promise.all(selected.slice(index, index + 5).map(id => myFetch<ShowHNItem | null>(`${base}/item/${id}.json`, { retry: 0 }))))
    }
    return parseShowHNItems(items)
  }
})
