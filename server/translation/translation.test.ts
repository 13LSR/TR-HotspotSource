import { afterEach, describe, expect, it, vi } from "vitest"
import { createDatabase } from "db0"
import sqlite from "db0/connectors/better-sqlite3"
import type { NewsItem } from "@shared/types"
import { applyTranslations, translationTexts } from "@shared/translation"
import { TranslationStore } from "./store"
import { translationConfig } from "./config"
import { translateSource } from "./service"
import { translateText, translationKey } from "./provider"

function item(id = "1", description = "An open-source developer toolkit"): NewsItem {
  return {
    id,
    title: "Acme/Toolkit",
    url: "https://example.com",
    extra: { hover: description, github: { owner: "Acme", name: "Toolkit", avatar: "", stars: 10, dailyStars: 2 } },
  }
}

function setup(overrides: Partial<ReturnType<typeof translationConfig>> = {}) {
  const db = createDatabase(sqlite({ name: ":memory:" }))
  const store = new TranslationStore(db)
  const config = { ...translationConfig({ TRANSLATION_ENABLED: "true" }), ...overrides }
  const tasks: Promise<void>[] = []
  let timestamp = Date.UTC(2026, 11, 8, 10)
  const translate = vi.fn(async () => "开源开发者工具包")
  const deps = { store, config, translate, schedule: (work: Promise<void>) => {
    tasks.push(work)
  }, now: () => timestamp }
  return {
    db,
    store,
    config,
    tasks,
    translate,
    deps,
    advance: (ms: number) => {
      timestamp += ms
    },
    flush: async () => {
      await Promise.all(tasks.splice(0))
    },
  }
}

describe("translation cache and worker", () => {
  const databases: ReturnType<typeof createDatabase>[] = []
  afterEach(async () => {
    await Promise.all(databases.splice(0).map(db => db.dispose()))
  })
  async function context(overrides = {}) {
    const ctx = setup(overrides)
    databases.push(ctx.db)
    await ctx.store.init()
    return ctx
  }

  it("returns originals without waiting for the provider, then serves cached translations", async () => {
    const ctx = await context()
    let finish!: (value: string) => void
    ctx.translate.mockImplementationOnce(() => new Promise((resolve) => {
      finish = resolve
    }))
    const first = await translateSource("github", [item()], ctx.deps)
    expect(first).toMatchObject({ status: "pending", translations: [] })
    await vi.waitFor(() => expect(ctx.translate).toHaveBeenCalledTimes(1))
    finish("开源开发者工具包")
    await ctx.flush()
    const next = await translateSource("github", [item()], ctx.deps)
    expect(next.status).toBe("ready")
    expect(next.translations[0].translated).toBe("开源开发者工具包")
    expect(ctx.translate).toHaveBeenCalledTimes(1)
  })

  it("reuses text across aliases and metric changes, only translates changed text", async () => {
    const ctx = await context()
    await translateSource("github", [item()], ctx.deps)
    await ctx.flush()
    const changed = item()
    changed.extra!.github!.stars = 900
    changed.extra!.github!.dailyStars = 200
    changed.pubDate = Date.now()
    expect((await translateSource("github-trending-today", [changed], ctx.deps)).status).toBe("ready")
    await translateSource("github", [item("1", "A new code editor")], ctx.deps)
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(2)
  })

  it("deduplicates concurrent visitors and identical descriptions", async () => {
    const ctx = await context()
    const secondWorker = new TranslationStore(ctx.db)
    await Promise.all(Array.from({ length: 12 }, (_, i) =>
      translateSource("github", [item(), item("2")], { ...ctx.deps, store: i % 2 ? secondWorker : ctx.store })))
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(1)
    expect((await translateSource("github", [item(), item("2")], ctx.deps)).translations).toHaveLength(2)
  })

  it("atomically caps both request and character reservations", async () => {
    const ctx = await context()
    const results = await Promise.all(Array.from({ length: 10 }, () => ctx.store.reserve("2026-12-08", 1, 10, 3, 25)))
    expect(results.filter(Boolean)).toHaveLength(2)
    expect(await ctx.store.budget("2026-12-08")).toEqual({ requests: 2, characters: 20 })
  })

  it("honors a global daily budget and resets on a new UTC day", async () => {
    const ctx = await context({ dailyRequests: 1 })
    await translateSource("github", [item()], ctx.deps)
    await ctx.flush()
    expect((await translateSource("github", [item("2", "A new editor")], ctx.deps)).status).toBe("budget")
    ctx.advance(86400000)
    await translateSource("github", [item("2", "A new editor")], ctx.deps)
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(2)
  })

  it("fails closed when the character budget is too small or requests are zero", async () => {
    for (const overrides of [{ dailyCharacters: 2 }, { dailyRequests: 0 }]) {
      const ctx = await context(overrides)
      expect((await translateSource("github", [item()], ctx.deps)).status).toBe("budget")
      expect(ctx.tasks).toHaveLength(0)
      expect(ctx.translate).not.toHaveBeenCalled()
    }
  })

  it("uses bounded batches and applies backoff without spending more during backoff", async () => {
    const ctx = await context({ batchSize: 2 })
    ctx.translate.mockRejectedValue(new Error("timeout"))
    const items = [item("1", "First description"), item("2", "Second description"), item("3", "Third description")]
    await translateSource("github", items, ctx.deps)
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(2)
    const failed = await translateSource("github", items.slice(0, 2), ctx.deps)
    expect(failed.status).toBe("backoff")
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(2)
    ctx.advance(15 * 60 * 1000)
    await translateSource("github", items.slice(0, 2), ctx.deps)
    await ctx.flush()
    expect(ctx.translate).toHaveBeenCalledTimes(4)
  })

  it("recovers expired locks and rejects late writes from an old owner", async () => {
    const ctx = await context()
    const now = ctx.deps.now()
    expect(await ctx.store.acquire("old", now)).toBe(true)
    expect(await ctx.store.acquire("new", now + 1)).toBe(false)
    expect(await ctx.store.claim("key", "old", now)).toBe(true)
    expect(await ctx.store.acquire("new", now + 45001)).toBe(true)
    expect(await ctx.store.claim("key", "new", now + 45001)).toBe(true)
    await ctx.store.complete("key", "old", "旧译文", now + 45002)
    expect((await ctx.store.read(["key"])).get("key")?.translated).toBeNull()
    await ctx.store.complete("key", "new", "新译文", now + 45003)
    expect((await ctx.store.read(["key"])).get("key")?.translated).toBe("新译文")
  })

  it("does no work when disabled and keeps originals on provider failure", async () => {
    const ctx = await context({ enabled: false })
    expect((await translateSource("github", [item()], ctx.deps)).status).toBe("disabled")
    expect(ctx.tasks).toHaveLength(0)
  })
})

describe("translation identity and display", () => {
  it("changes identity with language version, model and text, not statistics", async () => {
    const config = translationConfig()
    const key = await translationKey("Hello world", config)
    expect(await translationKey("Hello world", config)).toBe(key)
    expect(await translationKey("Hello world", { ...config, version: "v2" })).not.toBe(key)
    expect(await translationKey("Hello world", { ...config, model: "index-mt-35b" })).not.toBe(key)
    expect(await translationKey("Hello again", config)).not.toBe(key)
  })

  it("preserves names and only selects sentence headings for unsplit Show HN items", () => {
    const product: NewsItem = { ...item(), title: "Cool App", extra: { product: { platform: "producthunt", description: "Build apps quickly", votes: 1, comments: 2, discussionUrl: "" } } }
    expect(translationTexts("producthunt", [product]).map(t => t.field)).toEqual(["description"])
    expect(translationTexts("showhn", [{ ...product, title: "A tool for building apps", extra: {} }])[0].field).toBe("title")
    expect(translationTexts("showhn", [{ ...product, extra: {} }])).toEqual([])
    expect(translationTexts("github", [item("1", "已经是中文"), item("2", "x".repeat(1501))])).toEqual([])
  })

  it("never applies old translations to changed content or mutates original items", () => {
    const original = item()
    const translations = [{ itemId: "1", field: "description" as const, original: original.extra!.hover!, translated: "中文简介" }]
    expect(applyTranslations("github", [original], translations)[0].extra!.hover).toBe("中文简介")
    expect(original.extra!.hover).toBe("An open-source developer toolkit")
    expect(applyTranslations("github", [item("1", "Changed description")], translations)[0].extra!.hover).toBe("Changed description")
    expect(applyTranslations("github", [original], translations)[0].title).toBe("Acme/Toolkit")
  })
})

describe("index-Translate protocol", () => {
  it("uses the documented chat API and restores code, URLs and version numbers", async () => {
    const config = translationConfig()
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "运行 ⟦KEEP_0⟧，版本 ⟦KEEP_1⟧，访问 ⟦KEEP_2⟧" }, finish_reason: "stop" }] })))
    const text = await translateText("Run `npm install` with v2.1 at https://example.com", config, fetcher)
    expect(text).toBe("运行 `npm install`，版本 v2.1，访问 https://example.com")
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://index-translate.bilibili.com/v1/chat/completions")
    expect(JSON.parse(init.body as string)).toMatchObject({ model: "index-mt-9b", chat_template_kwargs: { enable_thinking: false }, stream: false })
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it.each([
    { choices: [] },
    { choices: [{ message: { content: "英文" }, finish_reason: "length" }] },
    { choices: [{ message: { content: "Still English" }, finish_reason: "stop" }] },
    { choices: [{ message: { content: "<think>思考</think>中文" }, finish_reason: "stop" }] },
  ])("rejects malformed, truncated and non-Chinese output: %j", async (response) => {
    await expect(translateText("English text", translationConfig(), async () => new Response(JSON.stringify(response)))).rejects.toThrow()
  })

  it("rejects altered protected tokens, rate limits and aborts instead of retrying", async () => {
    await expect(translateText("Use `code`", translationConfig(), async () => new Response(JSON.stringify({ choices: [{ message: { content: "使用代码" }, finish_reason: "stop" }] })))).rejects.toThrow("protected")
    const limited = vi.fn(async () => new Response("", { status: 429 }))
    await expect(translateText("Hello", translationConfig(), limited)).rejects.toThrow("429")
    expect(limited).toHaveBeenCalledTimes(1)
    const timeout = vi.fn(async (_url, init) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("timeout")), { once: true })
    }))
    await expect(translateText("Hello", { ...translationConfig(), timeoutMs: 10 }, timeout)).rejects.toThrow("timeout")
    expect(timeout).toHaveBeenCalledTimes(1)
  })
})
