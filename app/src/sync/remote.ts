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
  /** Calls `onRow` for every row another device (or this one) stores from now on. Returns a function that stops it. */
  subscribe(onRow: (row: RemoteRow) => void): () => void
}

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error'
