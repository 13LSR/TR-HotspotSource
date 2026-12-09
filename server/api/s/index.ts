import { createError, defineEventHandler, getQuery } from "h3"
import { sources } from "@shared/sources"
import { TTL } from "@shared/consts"
import type { SourceID, SourceResponse } from "@shared/types"
import { logger } from "#/utils/logger"
import { getters } from "#/getters"
import { getCacheTable } from "#/database/cache"
import type { CacheInfo } from "#/types"

const info = {
  LICENCE: "AGPL-3.0-only",
  Github: "https://github.com/13LSR/TR-HotspotSource",
  Attribution: "https://github.com/13LSR/TR-HotspotSource/blob/main/NOTICE.md",
}

export default defineEventHandler(async (event): Promise<SourceResponse> => {
  try {
    const query = getQuery(event)
    const latest = query.latest !== undefined && query.latest !== "false"
    let id = query.id as SourceID
    const isValid = (id: SourceID) => !id || !sources[id] || !getters[id]

    if (isValid(id)) {
      const redirectID = sources?.[id]?.redirect
      if (redirectID) id = redirectID
      if (isValid(id)) throw new Error("Invalid source id")
    }

    const cacheTable = await getCacheTable()
    // Date.now() in Cloudflare Worker will not update throughout the entire runtime.
    const now = Date.now()
    let cache: CacheInfo | undefined
    if (cacheTable) {
      cache = await cacheTable.get(id)
      if (cache && id !== "community") {
      // if (cache) {
        // interval 刷新间隔，对于缓存失效也要执行的。本质上表示本来内容更新就很慢，这个间隔内可能内容压根不会更新。
        // 默认 10 分钟，是低于 TTL 的，但部分 Source 的更新间隔会超过 TTL，甚至有的一天更新一次。
        if (now - cache.updated < sources[id].interval) {
          return {
            status: "success",
            id,
            updatedTime: cache.updated,
            items: cache.items,
            info,
          }
        }

        // 而 TTL 缓存失效时间，在时间范围内，就算内容更新了也要用这个缓存。
        // 复用缓存是不会更新时间的。
        if (now - cache.updated < TTL) {
          // 有 latest
          // 没有 latest，但服务器禁止登录

          // 没有 latest
          // 有 latest，服务器可以登录但没有登录
          if (!latest || (!event.context.disabledLogin && !event.context.user)) {
            return {
              status: "cache",
              id,
              updatedTime: cache.updated,
              items: cache.items,
              info,
            }
          }
        }
      }
    }

    try {
      const result = await getters[id]()
      const items = Array.isArray(result) ? result : result.items
      const updatedTime = Array.isArray(result) ? now : result.updatedTime
      const sourceInfo = Array.isArray(result) ? info : { ...info, ...result.info }
      const maxItems = sources[id].maxItems
      const newData = maxItems === null ? items : items.slice(0, maxItems ?? 30)
      if (cacheTable && updatedTime > 0 && updatedTime !== cache?.updated && (newData.length || sources[id].cacheEmpty || id === "community")) {
        if (event.context.waitUntil) event.context.waitUntil(cacheTable.set(id, newData, updatedTime))
        else await cacheTable.set(id, newData, updatedTime)
      }
      logger.success(`fetch ${id} latest`)
      return {
        status: "success",
        id,
        updatedTime,
        items: newData,
        info: sourceInfo,
      }
    } catch (e) {
      if (cache!) {
        return {
          status: "cache",
          id,
          updatedTime: cache.updated,
          items: cache.items,
          info: id === "community" ? { ...info, community: { message: "暂时无法读取采集状态，正在显示上次成功抓取的缓存。" } } : info,
        }
      } else {
        throw e
      }
    }
  } catch (e: any) {
    logger.error(e)
    throw createError({
      statusCode: 500,
      message: e instanceof Error ? e.message : "Internal Server Error",
    })
  }
})
