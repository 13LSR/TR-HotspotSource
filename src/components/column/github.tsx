import type { NewsItem } from "@shared/types"
import { TranslationToolbar } from "./translation"
import { useRelativeTime } from "~/hooks/useRelativeTime"
import { useSourceTranslation } from "~/hooks/useSourceTranslation"

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

export function GithubList({ id, items, updatedTime }: { id: "github" | "github-trending-today", items: NewsItem[], updatedTime: string | number }) {
  const translation = useSourceTranslation(id, items)
  const relative = useRelativeTime(updatedTime)
  return (
    <div>
      <TranslationToolbar {...translation} />
      <ol className="flex flex-col">
        {translation.items.map((item) => {
          const github = item.extra?.github
          const description = item.extra?.hover
          return (
            <li key={item.id} className="px-2 py-4 border-b border-neutral-400/15 last:border-b-0 hover:bg-neutral-400/5 rounded-md">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:underline" title={item.title}>
                    {github && (
                      <span className="relative h-7 w-7 shrink-0 rounded-md overflow-hidden bg-neutral-400/10 flex items-center justify-center">
                        <span aria-hidden="true" className="i-ph:github-logo text-xl op-60" />
                        <img
                          src={github.avatar}
                          alt={`${github.owner} 的头像`}
                          width={28}
                          height={28}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover"
                          onError={event => event.currentTarget.style.display = "none"}
                        />
                      </span>
                    )}
                    <span className="min-w-0 text-base font-semibold break-words">{github?.name || item.title}</span>
                  </a>
                  {github && <p className="text-xs op-60 mt-1 break-words">{github.owner}</p>}
                </div>
                <div className="shrink-0 text-right text-sm tabular-nums pt-1">
                  <div title={github?.stars == null ? "总 Star 数暂无" : `总 Star：${github.stars.toLocaleString("zh-CN")}`}>
                    {github ? `★ ${github.stars === null ? "—" : compact.format(github.stars)}` : item.extra?.info || "★ —"}
                  </div>
                  <div className="mt-1 text-xs text-green-700 dark:text-green-400" title={github?.dailyStars == null ? "今日新增 Star 暂无" : `GitHub 日榜今日新增 Star：${github.dailyStars.toLocaleString("zh-CN")}`}>
                    {github?.dailyStars == null ? "—" : `+${compact.format(github.dailyStars)}`}
                    {" 今日"}
                  </div>
                </div>
              </div>
              {description && <p className="text-sm op-80 mt-2 break-words leading-relaxed">{description}</p>}
              <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-3 flex flex-wrap gap-x-1">
                <span>GITHUB TRENDING</span>
                {relative && (
                  <span>
                    ·
                    {relative}
                    更新
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
