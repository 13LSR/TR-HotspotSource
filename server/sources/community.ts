import process from "node:process"
import { SETUP_MESSAGE, fetchCommunity, monthlyLimit } from "./community/fetch"
import { CommunityStore } from "./community/store"

export default defineSource(async () => {
  try {
    const store = new CommunityStore(useDatabase())
    if (process.env.INIT_TABLE !== "false") await store.init()
    const token = process.env.BRIGHTDATA_API_KEY?.trim()
    if (!token || process.env.ENABLE_CACHE === "false") {
      const state = await store.read()
      return { items: state.items, updatedTime: state.updated, info: { community: { message: SETUP_MESSAGE } } }
    }
    return await fetchCommunity({
      store,
      monthlyLimit: monthlyLimit(process.env.BRIGHTDATA_MONTHLY_RECORDS),
      now: Date.now,
      request: (path, options = {}) => myFetch<unknown>(`https://api.brightdata.com${path}`, {
        method: options.method,
        query: options.query,
        body: options.body as Record<string, unknown> | undefined,
        headers: { Authorization: `Bearer ${options.billing ? process.env.BRIGHTDATA_BILLING_API_KEY?.trim() || token : token}` },
        timeout: 8000,
        retry: 0,
      }),
    })
  } catch {
    throw new Error("社区音量暂不可用，请检查 D1 绑定及 INIT_TABLE 配置。")
  }
})
