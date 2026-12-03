import type { Item } from './items'

/** An item as the server holds it, with the time the server stored it. */
export interface RemoteRow extends Item {
  updated_at: string
}

/** What the sync engine needs from a server. The real one is Supabase; tests use an in-memory one. */
export interface Remote {
  /** Rows stored at or after `since` (all rows when null), oldest first. */
  pull(since: string | null): Promise<RemoteRow[]>
  /** Stores the items (insert or overwrite) and returns them as stored. */
  push(items: Item[]): Promise<RemoteRow[]>
  /**
   * Calls `onRow` for every row another device (or this one) stores from now on, and `onConnect` each time the live
   * connection is (re)established, since rows stored while it was down were not announced. Returns a function that stops it.
   */
  subscribe(onRow: (row: RemoteRow) => void, onConnect?: () => void): () => void
}

/** Thrown by `push` when the server refuses the items themselves (too large, malformed): sending them again will not help. */
export class Rejected extends Error {}

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error'
