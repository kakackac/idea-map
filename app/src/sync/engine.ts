import type { Data } from '../model/types'
import { type Item, diff, flatten, keyOf, rebuild } from './items'
import type { Remote, RemoteRow, SyncStatus } from './remote'

export const SYNC_KEY = 'idea-map-sync-v1'
const RETRY_MS = 30_000
const CHUNK = 100
const KINDS = ['sector', 'idea', 'block']

interface Meta {
  /** Whose notes this device holds. Set once the first exchange with the server has worked. */
  user: string | null
  /** The newest server time already pulled. */
  cursor: string | null
  /** Keys changed on this device and not yet stored by the server. */
  dirty: string[]
}

interface Options {
  remote: Remote
  userId: string
  getData(): Data
  setData(d: Data): void
  subscribe(fn: () => void): () => void
  storage: Storage
  onStatus(s: SyncStatus): void
  debounceMs?: number
}

export interface Engine {
  start(): Promise<void>
  stop(): void
  /** Uploads what is waiting, now. True when nothing is left waiting. */
  flush(): Promise<boolean>
  /** How many changes are waiting to be uploaded. */
  pending(): number
}

function readMeta(storage: Storage): Meta {
  try {
    const m = JSON.parse(storage.getItem(SYNC_KEY) ?? 'null')
    if (m && typeof m === 'object' && Array.isArray(m.dirty)) {
      return { user: typeof m.user === 'string' ? m.user : null, cursor: typeof m.cursor === 'string' ? m.cursor : null, dirty: m.dirty.filter((k: unknown) => typeof k === 'string') }
    }
  } catch {
    // unreadable bookkeeping is treated as none: the next start links the device again
  }
  return { user: null, cursor: null, dirty: [] }
}

const isRow = (r: unknown): r is RemoteRow =>
  typeof r === 'object' && r !== null && KINDS.includes((r as RemoteRow).kind) && typeof (r as RemoteRow).id === 'string' && typeof (r as RemoteRow).updated_at === 'string'

/**
 * Keeps this device's notes and the server's the same.
 * Local changes are noticed by comparing the notes before and after, queued, and uploaded; rows from other devices are
 * applied unless the same item has a local change still waiting (which will then overwrite it: the later write wins).
 */
export function createEngine(o: Options): Engine {
  const debounce = o.debounceMs ?? 800
  let known = new Map<string, Item>()
  let dirty = new Set<string>()
  const rev = new Map<string, number>()
  let cursor: string | null = null
  let linked = false
  let stopped = true
  let applying = false
  let pushing: Promise<void> | null = null
  let pulling: Promise<void> | null = null
  let failed = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let retry: ReturnType<typeof setTimeout> | null = null
  const cleanup: (() => void)[] = []

  const saveMeta = () => {
    const meta: Meta = { user: linked ? o.userId : null, cursor, dirty: [...dirty] }
    try {
      o.storage.setItem(SYNC_KEY, JSON.stringify(meta))
    } catch {
      // storage full: the queue lives on in memory for this session
    }
  }
  const report = () => {
    if (stopped) return
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    o.onStatus(failed ? (offline ? 'offline' : 'error') : dirty.size || pushing || pulling ? 'syncing' : 'synced')
  }
  const mark = (keys: string[]) => {
    for (const k of keys) {
      dirty.add(k)
      rev.set(k, (rev.get(k) ?? 0) + 1)
    }
  }
  const schedule = (ms = debounce) => {
    if (stopped) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void push()
    }, ms)
  }
  const scheduleRetry = () => {
    if (stopped || retry) return
    retry = setTimeout(() => {
      retry = null
      void sync()
    }, RETRY_MS)
  }

  const heights = () => {
    const h = new Map<string, number>()
    for (const i of o.getData().ideas) for (const b of i.blocks) if (b.h) h.set(`block:${i.id}:${b.id}`, b.h)
    return h
  }
  /** Replaces the notes on screen with `items`, without treating that as something the person changed. */
  const show = (items: Map<string, Item>) => {
    applying = true
    try {
      o.setData(rebuild(items.values(), heights()))
    } finally {
      applying = false
    }
    known = flatten(o.getData())
  }

  const onLocalChange = () => {
    if (applying || stopped) return
    const next = flatten(o.getData())
    const keys = diff(known, next)
    known = next
    if (!keys.length) return
    mark(keys)
    saveMeta()
    report()
    schedule()
  }

  /** Takes rows from the server into the notes. Rows for items with a local change waiting are skipped. */
  const apply = (rows: RemoteRow[], advance: boolean) => {
    const items = new Map(known)
    let changed = false
    for (const r of rows) {
      if (!isRow(r)) continue
      if (advance && (cursor === null || r.updated_at > cursor)) cursor = r.updated_at
      const key = keyOf(r)
      if (dirty.has(key)) continue
      const had = items.get(key)
      if (r.deleted) {
        if (had) {
          items.delete(key)
          changed = true
        }
      } else if (r.data && typeof r.data === 'object') {
        const item: Item = { kind: r.kind, id: r.id, data: r.data }
        if (!had || JSON.stringify(had.data) !== JSON.stringify(item.data)) {
          items.set(key, item)
          changed = true
        }
      }
    }
    if (changed) show(items)
  }

  /** The first exchange for this person on this device: the server's copy wins where both have an item; what only this device has is uploaded. */
  const link = async () => {
    const rows = (await o.remote.pull(null)).filter(isRow)
    if (stopped) return
    const onServer = new Set(rows.map(keyOf))
    dirty = new Set([...dirty].filter((k) => !onServer.has(k)))
    apply(rows, true)
    mark([...known.keys()].filter((k) => !onServer.has(k)))
    linked = true
    saveMeta()
  }

  const pull = (): Promise<void> => {
    if (stopped) return Promise.resolve()
    pulling ??= (async () => {
      try {
        if (!linked) await link()
        else apply(await o.remote.pull(cursor), true)
        failed = false
        saveMeta()
      } catch {
        failed = true
        scheduleRetry()
      } finally {
        pulling = null
        report()
      }
    })()
    return pulling
  }

  const push = (): Promise<void> => {
    if (stopped || !linked || !dirty.size) return pushing ?? Promise.resolve()
    pushing ??= (async () => {
      const keys = [...dirty]
      const sent = new Map(keys.map((k) => [k, rev.get(k) ?? 0]))
      const items = keys.map((k): Item => {
        const it = known.get(k)
        if (it) return it
        const at = k.indexOf(':')
        return { kind: k.slice(0, at) as Item['kind'], id: k.slice(at + 1), data: {}, deleted: true }
      })
      let ok = true
      try {
        for (let n = 0; n < items.length; n += CHUNK) {
          const part = items.slice(n, n + CHUNK)
          await o.remote.push(part)
          // Uploaded, unless it changed again while the upload was on its way.
          for (const it of part) {
            const k = keyOf(it)
            if ((rev.get(k) ?? 0) === sent.get(k)) dirty.delete(k)
          }
        }
        failed = false
      } catch {
        ok = false
        failed = true
        scheduleRetry()
      } finally {
        pushing = null
        saveMeta()
        report()
      }
      if (ok && dirty.size) schedule()
    })()
    report()
    return pushing
  }

  const sync = async () => {
    await pull()
    await push()
  }

  return {
    async start() {
      stopped = false
      const meta = readMeta(o.storage)
      if (meta.user && meta.user !== o.userId) {
        // This device holds someone else's notes. They must not end up in this account: start from nothing.
        applying = true
        try {
          o.setData(rebuild([]))
        } finally {
          applying = false
        }
        dirty = new Set()
        cursor = null
        linked = false
      } else {
        dirty = new Set(meta.dirty)
        cursor = meta.cursor
        linked = meta.user === o.userId
      }
      for (const k of dirty) rev.set(k, 1)
      known = flatten(o.getData())
      saveMeta()
      cleanup.push(o.subscribe(onLocalChange))
      cleanup.push(o.remote.subscribe((row) => !stopped && linked && apply([row], false)))
      if (typeof window !== 'undefined') {
        const wake = () => void sync()
        const visible = () => document.visibilityState === 'visible' && wake()
        window.addEventListener('online', wake)
        document.addEventListener('visibilitychange', visible)
        cleanup.push(() => {
          window.removeEventListener('online', wake)
          document.removeEventListener('visibilitychange', visible)
        })
      }
      report()
      await sync()
    },
    stop() {
      stopped = true
      if (timer) clearTimeout(timer)
      if (retry) clearTimeout(retry)
      timer = retry = null
      cleanup.splice(0).forEach((fn) => fn())
    },
    async flush() {
      if (timer) clearTimeout(timer)
      timer = null
      if (!linked) await pull()
      if (pushing) await pushing
      await push()
      return linked && dirty.size === 0
    },
    pending: () => dirty.size,
  }
}
