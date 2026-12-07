interface Res {
  version: string
  title: string
  description: string
  home_page_url: string
  feed_url: string
  icon: string
  favicon: string
  items: {
    url: string
    date_modified?: string
    content_html: string
    date_published: string
    title: string
    id: string
  }[]
}

const share = defineSource(async () => {
  const feeds = await Promise.allSettled(["create", "ideas", "programmer", "share"].map(async (node) => {
    const feed = await myFetch<Res>(`https://www.v2ex.com/feed/${node}.json`)
    if (!Array.isArray(feed?.items)) throw new Error(`Invalid V2EX feed: ${node}`)
    return feed.items
  }))
  const topics = new Map<string, Res["items"][number]>()
  const timestamp = (item: Res["items"][number]) => Date.parse(item.date_modified ?? item.date_published) || 0
  for (const feed of feeds) {
    if (feed.status === "rejected") continue
    for (const item of feed.value) {
      if (!item?.id || !item.title || !item.url) continue
      const previous = topics.get(item.id)
      if (!previous || timestamp(item) > timestamp(previous)) topics.set(item.id, item)
    }
  }
  // Keep the API's stale-cache fallback when no node returns usable topics.
  if (!topics.size) throw new Error("V2EX feeds returned no usable topics")
  return [...topics.values()].sort((a, b) => timestamp(b) - timestamp(a)).map(item => ({
    id: item.id,
    title: item.title,
    extra: {
      date: item.date_modified ?? item.date_published,
    },
    url: item.url,
  }))
})

export default defineSource({
  "v2ex": share,
  "v2ex-share": share,
})
