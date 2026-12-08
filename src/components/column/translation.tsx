import type { TranslationResponse } from "@shared/translation"

export function TranslationToolbar({ original, toggleOriginal, status }: {
  original: boolean
  toggleOriginal: () => void
  status?: TranslationResponse["status"]
}) {
  const message = original
    ? "原文模式 · 已停止发起新翻译"
    : status === "budget"
      ? "今日翻译预算已用完，未翻译内容显示原文"
      : status === "backoff" || status === "unavailable"
        ? "翻译暂不可用，保留原文，稍后再试"
        : status === "disabled"
          ? "翻译尚未启用，当前显示原文"
          : status === "pending" || !status
            ? "中文优先 · 新内容翻译中，先显示原文"
            : "中文优先 · 产品名、仓库名保留原文"
  return (
    <div className="px-2 py-3 border-b border-neutral-400/15">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={original}
          onClick={toggleOriginal}
          className="shrink-0 rounded-md border border-neutral-400/30 px-3 py-1 text-xs hover:bg-neutral-400/10 focus-visible:outline-auto"
        >
          {original ? "查看中文" : "查看原文"}
        </button>
        <span className="text-xs op-60 leading-relaxed">英文很吊？！那就切换回原文省省翻译token👉👈</span>
      </div>
      <p aria-live="polite" className="mt-2 text-xs op-60">{message}</p>
    </div>
  )
}
