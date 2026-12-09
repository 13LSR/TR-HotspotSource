import type { colors } from "unocss/preset-mini"
import type { columns, fixedColumnIds } from "./metadata"
import type { originSources } from "./pre-sources"

export type Color = "primary" | Exclude<keyof typeof colors, "current" | "inherit" | "transparent" | "black" | "white">

type ConstSources = typeof originSources
type MainSourceID = keyof(ConstSources)

export type SourceID = {
  [Key in MainSourceID]: ConstSources[Key] extends { disable?: true } ? never :
    ConstSources[Key] extends { sub?: infer SubSource } ? {
    // @ts-expect-error >_<
      [SubKey in keyof SubSource]: SubSource[SubKey] extends { disable?: true } ? never : `${Key}-${SubKey}`
    }[keyof SubSource] | Key : Key;
}[MainSourceID]

export type AllSourceID = {
  [Key in MainSourceID]: ConstSources[Key] extends { sub?: infer SubSource } ? keyof {
    // @ts-expect-error >_<
    [SubKey in keyof SubSource as `${Key}-${SubKey}`]: never
  } | Key : Key
}[MainSourceID]

// export type DisabledSourceID = Exclude<SourceID, MainSourceID>

export type ColumnID = keyof typeof columns
export type Metadata = Record<ColumnID, Column>

export interface PrimitiveMetadata {
  updatedTime: number
  data: Record<FixedColumnID, SourceID[]>
  action: "init" | "manual" | "sync"
}

export type FixedColumnID = (typeof fixedColumnIds)[number]
export type HiddenColumnID = Exclude<ColumnID, FixedColumnID>

export interface OriginSource extends Partial<Omit<Source, "name" | "redirect">> {
  name: string
  sub?: Record<string, {
    /**
     * Subtitle 小标题
     */
    title: string
    // type?: "hottest" | "realtime"
    // desc?: string
    // column?: ManualColumnID
    // color?: Color
    // home?: string
    // disable?: boolean
    // interval?: number
  } & Partial<Omit<Source, "title" | "name" | "redirect">>>
}

export interface Source {
  name: string
  /**
   * 刷新的间隔时间
   */
  interval: number
  color: Color
  /** Maximum stored items; null keeps the full list. Default: 30. */
  maxItems?: number | null
  /** Cache a successful empty result, e.g. no recent model launches. */
  cacheEmpty?: boolean

  /**
   * Subtitle 小标题
   */
  title?: string
  desc?: string
  /**
   * Default normal timeline
   */
  type?: "hottest" | "realtime"
  column?: HiddenColumnID
  home?: string
  /**
   * @default false
   */
  disable?: boolean | "cf"
  redirect?: SourceID
}

export interface Column {
  name: string
  sources: SourceID[]
}

export interface OpenRouterRanking {
  kind: "ranking"
  provider: string
  tokens: number
  /** Fraction of all models' token usage, not only the top 20. */
  share: number
  rank: number
  rankChange: number | "new" | null
  snapshotAt: number
  comparedAt: number | null
}

export interface OpenRouterLatest {
  kind: "latest"
  provider: string
  createdAt: number
  /** USD per million tokens; null means unavailable or dynamic. */
  inputPrice: number | null
  outputPrice: number | null
}

export interface ProductInfo {
  platform: "producthunt" | "showhn"
  description?: string
  /** Null means the upstream did not supply this statistic. */
  votes: number | null
  comments: number | null
  discussionUrl: string
}

export interface GithubInfo {
  owner: string
  name: string
  avatar: string
  /** Null means the upstream did not provide a valid count. */
  stars: number | null
  /** GitHub's daily Trending gain, not a rank change or a locally computed delta. */
  dailyStars: number | null
}

export interface CommunityInfo {
  name: string
  handle: string
  avatar?: string
  likes: number | null
  reposts: number | null
}

export interface NewsItem {
  id: string | number // unique
  title: string
  url: string
  mobileUrl?: string
  pubDate?: number | string
  extra?: {
    community?: CommunityInfo
    github?: GithubInfo
    product?: ProductInfo
    openrouter?: OpenRouterRanking | OpenRouterLatest
    hover?: string
    date?: number | string
    info?: false | string
    diff?: number
    icon?: false | string | {
      url: string
      scale: number
    }
  }
}

export interface SourceResponse {
  status: "success" | "cache"
  id: SourceID
  updatedTime: number | string
  items: NewsItem[]
  info?: any
}
