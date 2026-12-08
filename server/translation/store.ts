import type { Database } from "db0"

export interface TranslationRow {
  key: string
  translated: string | null
  attempts: number
  retry_at: number
  lease_until: number
}
export interface TranslationBudget {
  requests: number
  characters: number
}

export class TranslationStore {
  constructor(private db: Database) {}

  async init() {
    await this.db.prepare(`CREATE TABLE IF NOT EXISTS translations (
      key TEXT PRIMARY KEY, translated TEXT, attempts INTEGER NOT NULL DEFAULT 0,
      retry_at INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0,
      owner TEXT, updated INTEGER NOT NULL
    )`).run()
    await this.db.prepare("CREATE INDEX IF NOT EXISTS translations_updated ON translations(updated)").run()
    await this.db.prepare(`CREATE TABLE IF NOT EXISTS translation_budget (
      day TEXT PRIMARY KEY, requests INTEGER NOT NULL, characters INTEGER NOT NULL
    )`).run()
    await this.db.prepare(`CREATE TABLE IF NOT EXISTS translation_lock (
      id INTEGER PRIMARY KEY, owner TEXT NOT NULL, lease_until INTEGER NOT NULL
    )`).run()
  }

  async read(keys: string[]) {
    if (!keys.length) return new Map<string, TranslationRow>()
    const rows = await this.db.prepare(`SELECT key, translated, attempts, retry_at, lease_until
      FROM translations WHERE key IN (${keys.map(() => "?").join(",")})`).all(...keys) as TranslationRow[]
    return new Map(rows.map(row => [row.key, row]))
  }

  async budget(day: string): Promise<TranslationBudget> {
    return await this.db.prepare("SELECT requests, characters FROM translation_budget WHERE day = ?").get(day) as TranslationBudget
      || { requests: 0, characters: 0 }
  }

  async acquire(owner: string, now: number) {
    return !!await this.db.prepare(`INSERT INTO translation_lock (id, owner, lease_until) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET owner = excluded.owner, lease_until = excluded.lease_until
      WHERE translation_lock.lease_until <= ? RETURNING id`).get(owner, now + 45000, now)
  }

  async release(owner: string) {
    await this.db.prepare("DELETE FROM translation_lock WHERE id = 1 AND owner = ?").run(owner)
  }

  async reserve(day: string, requests: number, characters: number, maxRequests: number, maxCharacters: number) {
    return !!await this.db.prepare(`INSERT INTO translation_budget (day, requests, characters)
      SELECT ?, ?, ? WHERE ? <= ? AND ? <= ?
      ON CONFLICT(day) DO UPDATE SET requests = requests + excluded.requests, characters = characters + excluded.characters
      WHERE requests + excluded.requests <= ? AND characters + excluded.characters <= ? RETURNING day`)
      .get(day, requests, characters, requests, maxRequests, characters, maxCharacters, maxRequests, maxCharacters)
  }

  async claim(key: string, owner: string, now: number) {
    return !!await this.db.prepare(`INSERT INTO translations (key, owner, lease_until, updated) VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET owner = excluded.owner, lease_until = excluded.lease_until, updated = excluded.updated
      WHERE translations.translated IS NULL AND translations.retry_at <= ? AND translations.lease_until <= ?
      RETURNING key`).get(key, owner, now + 45000, now, now, now)
  }

  async complete(key: string, owner: string, translated: string, now: number) {
    await this.db.prepare(`UPDATE translations SET translated = ?, lease_until = 0, retry_at = 0, owner = NULL, updated = ?
      WHERE key = ? AND owner = ?`).run(translated, now, key, owner)
  }

  async fail(key: string, owner: string, retryAt: number, now: number) {
    await this.db.prepare(`UPDATE translations SET attempts = attempts + 1, lease_until = 0, retry_at = ?, owner = NULL, updated = ?
      WHERE key = ? AND owner = ?`).run(retryAt, now, key, owner)
  }

  async prune(now: number) {
    // Bound maintenance work; successful translations are retained for 90 days.
    await this.db.prepare(`DELETE FROM translations WHERE key IN (
      SELECT key FROM translations WHERE updated < ? ORDER BY updated LIMIT 100
    )`).run(now - 90 * 86400000)
    await this.db.prepare("DELETE FROM translation_budget WHERE day < ?").run(new Date(now - 7 * 86400000).toISOString().slice(0, 10))
  }
}
