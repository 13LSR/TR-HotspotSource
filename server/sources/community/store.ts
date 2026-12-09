import type { Database } from "db0"
import type { NewsItem } from "@shared/types"

import type { CommunityDiagnostic } from "./parser"

export interface CommunityState {
  month: string
  used: number
  nextAt: number
  phase: "idle" | "discover" | "collect" | "uncertain"
  snapshot?: string
  started?: number
  limit?: number
  pending?: NewsItem[]
  errors?: number
  diagnostics?: CommunityDiagnostic[]
  items: NewsItem[]
  updated: number
  message?: string
}
const empty = (): CommunityState => ({ month: "", used: 0, nextAt: 0, phase: "idle", items: [], updated: 0 })
export class CommunityStore {
  constructor(private db: Database) {}
  async init() {
    await this.db.prepare("CREATE TABLE IF NOT EXISTS community_brightdata (id TEXT PRIMARY KEY, state TEXT NOT NULL, owner TEXT NOT NULL, lease_until INTEGER NOT NULL)").run()
  }

  async read(): Promise<CommunityState> {
    const row = await this.db.prepare("SELECT state FROM community_brightdata WHERE id = 'main'").get() as { state: string } | undefined
    return row ? JSON.parse(row.state) : empty()
  }

  async claim(owner: string, now: number): Promise<CommunityState | undefined> {
    const row = await this.db.prepare(
      "INSERT INTO community_brightdata (id, state, owner, lease_until) VALUES ('main', ?, ?, ?) ON CONFLICT(id) DO UPDATE SET owner = excluded.owner, lease_until = excluded.lease_until WHERE community_brightdata.lease_until <= ? RETURNING state",
    ).get(JSON.stringify(empty()), owner, now + 60000, now) as { state: string } | undefined
    return row ? JSON.parse(row.state) : undefined
  }

  async save(owner: string, state: CommunityState) {
    const row = await this.db.prepare("UPDATE community_brightdata SET state = ? WHERE id = 'main' AND owner = ? RETURNING id").get(JSON.stringify(state), owner)
    if (!row) throw new Error("社区音量：任务锁已失效，请稍后刷新。")
  }

  async release(owner: string) {
    await this.db.prepare("UPDATE community_brightdata SET owner = '', lease_until = 0 WHERE id = 'main' AND owner = ?").run(owner)
  }
}
