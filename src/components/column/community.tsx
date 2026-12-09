import { useMemo, useState } from "react"
import type { CommunityTopicSection } from "@shared/community-topics"
import { communityPublicMessage } from "@shared/community"
import { communityTopicMatches, communityTopicSections, communityTopics } from "@shared/community-topics"
import type { SourceResponse } from "@shared/types"
import { TranslationToolbar } from "./translation"
import { useSourceTranslation } from "~/hooks/useSourceTranslation"

const number = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 })
const date = new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })

export function CommunityList({ data }: { data: SourceResponse }) {
  const translation = useSourceTranslation("community", data.items)
  const [section, setSection] = useState<CommunityTopicSection>("models")
  const [category, setCategory] = useState("all")
  const groups = Object.entries(communityTopicSections[section].groups)
  const topics = useMemo(() => communityTopics(data.items), [data.items])
  const matches = (id: string | number, targetSection: CommunityTopicSection, targetGroup = "all") => communityTopicMatches(topics.get(String(id)), targetSection, targetGroup)
  const items = translation.items.filter(item => matches(item.id, section, category))
  const message = communityPublicMessage(data.info?.community?.message)
  const buttonClass = (active: boolean) => active ? "rounded-md border border-current px-3 py-1.5 text-xs font-semibold bg-neutral-400/15" : "rounded-md border border-neutral-400/20 px-3 py-1.5 text-xs op-70 hover:bg-neutral-400/10"
  const stale = !!data.updatedTime && Date.now() - Number(data.updatedTime) > 86400000
  return (
    <div>
      <TranslationToolbar {...translation} />
      <p role="status" className="text-xs op-70 px-2 py-2 leading-relaxed">
        {message || "每日采样官方账号动态，按发布时间排序。"}
        {data.info?.community?.retryAfterMs && " 页面会限次自动检查，长时间未完成可稍后手动刷新。"}
        {stale && " 当前为上次成功获取的缓存，部分动态可能已超过 3 天。"}
      </p>
      <div className="px-2 py-3 border-b border-neutral-400/15">
        <div role="group" aria-label="社区音量分类" className="flex flex-wrap gap-2">
          {(Object.keys(communityTopicSections) as CommunityTopicSection[]).map(key => (
            <button
              key={key}
              type="button"
              aria-pressed={section === key}
              className={buttonClass(section === key)}
              onClick={() => {
                setSection(key)
                setCategory("all")
              }}
            >
              {communityTopicSections[key].label}
              <span className="ml-1.5 op-60">{translation.items.filter(item => matches(item.id, key)).length}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label={section === "models" ? "模型发布源地区" : section === "products" ? "产品方向" : "动态类型"} className="mt-3 flex flex-wrap gap-2">
          {[["all", "全部"], ...groups].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={category === key} className={buttonClass(category === key)} onClick={() => setCategory(key)}>
              {label}
              <span className="ml-1.5 op-60">{translation.items.filter(item => matches(item.id, section, key)).length}</span>
            </button>
          ))}
        </div>
      </div>
      {!items.length && <p role="status" className="px-2 py-6 text-sm op-60">该分类暂时没有已采集的动态，可切换其他分类查看。</p>}
      <ol className="flex flex-col">
        {items.map((item) => {
          const author = item.extra?.community
          const published = Number(item.pubDate)
          return (
            <li key={item.id} className="px-2 py-4 border-b border-neutral-400/15 last:border-b-0">
              <div className="flex items-center gap-3">
                <span className="relative w-9 h-9 shrink-0 rounded-full overflow-hidden bg-neutral-400/10 flex items-center justify-center">
                  <span aria-hidden="true" className="i-ph:user text-xl op-60" />
                  {author?.avatar && <img src={author.avatar} alt={author.name} width={36} height={36} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" onError={event => event.currentTarget.style.display = "none"} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{author?.name || author?.handle}</p>
                  <p className="text-xs op-60">
                    @
                    {author?.handle}
                  </p>
                </div>
                {Number.isFinite(published) && <time dateTime={new Date(published).toISOString()} title={new Date(published).toLocaleString("zh-CN")} className="text-xs op-60 shrink-0">{date.format(published)}</time>}
              </div>
              <div className="flex flex-wrap gap-2 mt-2 text-xs op-60">
                {topics.get(String(item.id))?.groups.map(group => (
                  <span key={group}>
                    {communityTopicSections[section].label}
                    {" · "}
                    {groups.find(([key]) => key === group)?.[1]}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap break-words">{item.title}</p>
              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs op-70">
                <span title="点赞数">
                  ♡
                  {author?.likes == null ? "—" : number.format(author.likes)}
                </span>
                <span title="转发数">
                  ↻
                  {author?.reposts == null ? "—" : number.format(author.reposts)}
                </span>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="ml-auto hover:underline">查看 X 原帖 ↗</a>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
