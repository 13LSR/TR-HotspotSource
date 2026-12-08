import type { NewsItem } from "@shared/types"
import { TranslationToolbar } from "./translation"
import { useRelativeTime } from "~/hooks/useRelativeTime"
import { useSourceTranslation } from "~/hooks/useSourceTranslation"

const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})
const fullDateFormat = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  dateStyle: "medium",
  timeStyle: "short",
})

function ProductDate({ value }: { value?: string | number }) {
  const relative = useRelativeTime(value ?? "")
  const date = value === undefined ? Number.NaN : new Date(value).getTime()
  if (!Number.isFinite(date)) return <span>日期暂无</span>
  return (
    <time dateTime={new Date(date).toISOString()} title={`${fullDateFormat.format(date)}（北京时间）`}>
      {dateFormat.format(date)}
      {relative && (
        <span className="ml-1">
          (
          {relative}
          )
        </span>
      )}
    </time>
  )
}

export function ProductList({ id, items }: { id: "producthunt" | "showhn", items: NewsItem[] }) {
  const translation = useSourceTranslation(id, items)
  const incomplete = id === "producthunt" && items.some(item => item.extra?.product?.votes == null || item.extra?.product?.comments == null)
  return (
    <div>
      <TranslationToolbar {...translation} />
      {incomplete && <p className="text-xs op-60 px-2 pb-3">当前数据未提供完整赞数或评论数，暂无的统计以「—」显示。</p>}
      <ol className="flex flex-col">
        {translation.items.map(item => <ProductRow key={item.id} id={id} item={item} />)}
      </ol>
    </div>
  )
}

function ProductRow({ id, item }: { id: "producthunt" | "showhn", item: NewsItem }) {
  const product = item.extra?.product
  const description = product?.description || item.extra?.hover
  return (
    <li className="px-2 py-4 border-b border-neutral-400/15 last:border-b-0 hover:bg-neutral-400/5 rounded-md">
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-base font-semibold break-words hover:underline">
        {item.title}
      </a>
      {description && <p className="text-sm op-80 mt-2 break-words leading-relaxed">{description}</p>}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mt-3 text-neutral-600 dark:text-neutral-400">
        <span title={id === "showhn" ? "Hacker News points（得分）" : "Product Hunt 赞数"} className="font-semibold text-orange-700 dark:text-orange-300">
          ▲
          {" "}
          {product?.votes == null ? "—" : product.votes.toLocaleString("zh-CN")}
        </span>
        <span aria-hidden="true">·</span>
        <span>{id === "showhn" ? "SHOW HN" : "PRODUCT HUNT"}</span>
        <span aria-hidden="true">·</span>
        <a href={product?.discussionUrl || item.url} target="_blank" rel="noopener noreferrer" className="hover:underline" title="查看产品讨论">
          {product?.comments == null ? "—" : product.comments.toLocaleString("zh-CN")}
          {" "}
          评论
        </a>
        <span aria-hidden="true">·</span>
        <ProductDate value={item.pubDate} />
      </div>
    </li>
  )
}
