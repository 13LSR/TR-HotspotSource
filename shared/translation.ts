import { COMMUNITY_POST_LIMIT } from "./community"
import type { NewsItem } from "./types"

export type TranslationSource = "showhn" | "producthunt" | "github" | "github-trending-today" | "community"
export type TranslationField = "title" | "description"
export interface TranslationText {
  itemId: string
  field: TranslationField
  original: string
}
export interface TranslatedText extends TranslationText {
  translated: string
}
export interface TranslationResponse {
  translations: TranslatedText[]
  status: "ready" | "pending" | "backoff" | "budget" | "disabled" | "unavailable"
  retryAfterMs?: number
}

export function isTranslationSource(value: unknown): value is TranslationSource {
  return typeof value === "string" && ["showhn", "producthunt", "github", "github-trending-today", "community"].includes(value)
}

/** Counts, dates and ranks deliberately never enter the translation identity. */
export function translationTexts(source: TranslationSource, items: NewsItem[]): TranslationText[] {
  return items.slice(0, source === "community" ? COMMUNITY_POST_LIMIT : 30).flatMap((item) => {
    const texts: TranslationText[] = []
    const description = item.extra?.product?.description || item.extra?.hover
    const add = (field: TranslationField, original?: string) => {
      if (original && original.length <= 1500 && /[a-z]{2}/i.test(original) && !/[\u3400-\u9FFF]/.test(original))
        texts.push({ itemId: String(item.id), field, original })
    }
    add("description", description)
    if (source === "community") add("title", item.title)
    // Split Show HN headings already have a separate product name; leave that name alone.
    // Unsplit sentence headings still need translation. Short names stay verbatim.
    if (source === "showhn" && !description && item.title.trim().split(/\s+/).length >= 3)
      add("title", item.title)
    return texts
  })
}

export function applyTranslations(source: TranslationSource, items: NewsItem[], translations: TranslatedText[]): NewsItem[] {
  const lookup = new Map(translations.map(t => [JSON.stringify([t.itemId, t.field, t.original]), t.translated]))
  const text = (item: NewsItem, field: TranslationField, original?: string) =>
    original === undefined ? undefined : lookup.get(JSON.stringify([String(item.id), field, original])) ?? original
  return items.map((item) => {
    const product = item.extra?.product
    return {
      ...item,
      title: source === "showhn" || source === "community" ? text(item, "title", item.title)! : item.title,
      extra: {
        ...item.extra,
        hover: text(item, "description", item.extra?.hover),
        ...(product ? { product: { ...product, description: text(item, "description", product.description) } } : {}),
      },
    }
  })
}
