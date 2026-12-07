import { useState } from "react"
import type { NewsItem, SourceResponse } from "@shared/types"
import { OPENROUTER_DAY, OPENROUTER_RECENT_WINDOW, aggregateOpenRouterProviders, formatOpenRouterPrice, formatOpenRouterRankChange } from "@shared/openrouter"

const countFormat = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 2 })
const percentFormat = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

function Usage({ tokens }: { tokens: number }) {
  return <span title={`${tokens.toLocaleString("zh-CN")} tokens`} className="font-mono tabular-nums">{countFormat.format(tokens)}</span>
}

function ShareBar({ share }: { share: number }) {
  return <div className="h-1 rounded-full bg-violet-400/15 mt-2" aria-hidden="true"><div className="h-full rounded-full bg-violet-500/60" style={{ width: `${share * 100}%` }} /></div>
}

function ModelRanking({ items }: { items: NewsItem[] }) {
  return (
    <ol className="flex flex-col gap-1">
      {items.map((item) => {
        const meta = item.extra?.openrouter
        if (meta?.kind !== "ranking") return null
        return (
          <li key={item.id} className="flex gap-3 p-3 rounded-xl hover:bg-violet-400/10">
            <span className="font-mono text-lg op-50 w-6 shrink-0 tabular-nums">{String(meta.rank).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold break-words hover:underline">{item.title}</a>
              <div className="flex items-center justify-between gap-2 text-xs mt-1 op-70">
                <span>{meta.provider}</span>
                <span>{formatOpenRouterRankChange(meta.rankChange)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs mt-2">
                <span>
                  <Usage tokens={meta.tokens} />
                  {" "}
                  tokens
                </span>
                <span>
                  全榜
                  {percentFormat.format(meta.share)}
                </span>
              </div>
              <ShareBar share={meta.share} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function ProviderRanking({ items }: { items: NewsItem[] }) {
  const providers = aggregateOpenRouterProviders(items)
  return (
    <ol className="flex flex-col gap-1">
      {providers.map((provider, index) => (
        <li key={provider.name} className="p-3 rounded-xl hover:bg-violet-400/10">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">
              <span className="font-mono op-50 mr-3">{index + 1}</span>
              {provider.name}
            </span>
            <span className="font-mono text-violet-600 dark:text-violet-300">{percentFormat.format(provider.share)}</span>
          </div>
          <div className="flex justify-between gap-2 text-xs mt-2 op-70">
            <span>
              {provider.models}
              {" "}
              个上榜模型
            </span>
            <span>
              <Usage tokens={provider.tokens} />
              {" "}
              tokens
            </span>
          </div>
          <ShareBar share={provider.share} />
        </li>
      ))}
    </ol>
  )
}

export function OpenRouterList({ id, data }: { id: "openrouter-ranking" | "openrouter-latest", data: SourceResponse }) {
  const [view, setView] = useState<"models" | "providers">("models")
  const now = Date.now()
  const isRanking = id === "openrouter-ranking"
  const stale = now - Number(data.updatedTime) >= (isRanking ? OPENROUTER_DAY : 60 * 60 * 1000)
  const meta = data.items[0]?.extra?.openrouter
  const items = isRanking
    ? data.items
    : data.items.filter((item) => {
        const model = item.extra?.openrouter
        return model?.kind === "latest" && model.createdAt >= now - OPENROUTER_RECENT_WINDOW && model.createdAt <= now
      })
  const topTokens = isRanking ? aggregateOpenRouterProviders(items).reduce((total, p) => total + p.tokens, 0) : 0

  return (
    <div className="text-sm">
      {stale && <p role="status" className="text-xs text-amber-700 dark:text-amber-300 p-2">当前显示缓存快照，请刷新以重试获取最新数据。</p>}
      {isRanking
        ? (
            <>
              <div className="p-3 mb-2 rounded-xl bg-violet-400/10">
                <p className="text-xs op-70">OpenRouter 日榜 · 真实 token 用量 · 不含 BYOK</p>
                <p className="mt-2">
                  <span className="text-xl font-semibold"><Usage tokens={topTokens} /></span>
                  <span className="text-xs op-60 ml-2">
                    前
                    {items.length}
                    {" "}
                    名合计 tokens
                  </span>
                </p>
                <p className="text-xs op-60 mt-2">每 24 小时按访问刷新；提供商指模型开发方。</p>
              </div>
              <div className="flex flex-wrap gap-1 mb-2" role="group" aria-label="排行榜视图">
                <button type="button" aria-pressed={view === "models"} onClick={() => setView("models")} className={`px-3 py-2 rounded-lg text-xs ${view === "models" ? "bg-violet-500/20 font-semibold" : "op-60 hover:op-100"}`}>完整榜单 · 前 20 名</button>
                <button type="button" aria-pressed={view === "providers"} onClick={() => setView("providers")} className={`px-3 py-2 rounded-lg text-xs ${view === "providers" ? "bg-violet-500/20 font-semibold" : "op-60 hover:op-100"}`}>按提供商汇总 · 前 20 名内的份额</button>
              </div>
              <p className="px-3 text-xs op-60 mb-2">
                {view === "models" ? "份额 = 模型用量 ÷ 全榜模型用量。" : "份额 = 开发方上榜模型用量 ÷ 前 20 名总用量。"}
                同一模型的调用变体已合并。
              </p>
              {view === "models" ? <ModelRanking items={items} /> : <ProviderRanking items={items} />}
              <p className="text-xs op-60 p-3">
                {meta?.kind === "ranking" && meta.comparedAt
                  ? `名次变化对比上次日快照：${dateFormat.format(meta.comparedAt)}；新入榜表示上次未进前 20。`
                  : "暂无相邻日快照可供比较；累积次日快照后展示名次变化。"}
              </p>
            </>
          )
        : (
            <>
              <p className="text-xs op-60 px-3 py-2">
                最近 72 小时上架 · 每小时按访问刷新
                <br />
                价格单位：美元 / 百万 tokens（输入 / 输出）
              </p>
              {!items.length && <p className="p-6 text-center op-60">{stale ? "缓存中没有仍在最近 72 小时内的模型，请刷新确认。" : "最近 72 小时暂无新上架模型"}</p>}
              <ul className="flex flex-col gap-2">
                {items.map((item) => {
                  const model = item.extra?.openrouter
                  if (model?.kind !== "latest") return null
                  return (
                    <li key={item.id} className="p-3 rounded-xl hover:bg-violet-400/10">
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold break-words hover:underline">{item.title}</a>
                      <div className="text-xs op-60 mt-1">
                        {model.provider}
                        {" "}
                        · 上架
                        {" "}
                        {dateFormat.format(model.createdAt)}
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                        <div className="bg-violet-400/10 rounded-lg p-2">
                          <span className="op-60">输入</span>
                          <div className="font-mono mt-1">{formatOpenRouterPrice(model.inputPrice)}</div>
                        </div>
                        <div className="bg-violet-400/10 rounded-lg p-2">
                          <span className="op-60">输出</span>
                          <div className="font-mono mt-1">{formatOpenRouterPrice(model.outputPrice)}</div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <p className="text-xs op-60 p-3">显示目录基础单价；缓存、图片、音频等其他计费请查看模型页。</p>
            </>
          )}
      <p className="px-3 pb-3 text-xs op-50">
        数据快照
        {dateFormat.format(Number(data.updatedTime))}
        （北京时间）
      </p>
    </div>
  )
}
