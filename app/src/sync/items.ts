import { sampleData } from '../model/sample'
import type { Block, Data, Idea, Sector } from '../model/types'
import { repairData } from '../store/persist'

/**
 * The unit that travels between devices: one sector, one idea (title, links, pen strokes) or one block.
 * Two devices changing different items never overwrite each other.
 */
export interface Item {
  kind: 'sector' | 'idea' | 'block'
  /** Sector key, idea id, or `${ideaId}:${blockId}` for a block. */
  id: string
  data: Record<string, unknown>
  deleted?: boolean
}

export const keyOf = (i: Pick<Item, 'kind' | 'id'>): string => i.kind + ':' + i.id

// Notes are updated immutably, so an unchanged sector, idea or block is the very same object as before.
// Remembering the item made from each object lets `diff` skip everything that did not change.
const sectorCache = new WeakMap<object, Item & { data: { pos: number } }>()
const ideaCache = new WeakMap<object, Item>()
const blockCache = new WeakMap<object, Item>()

export function flatten(d: Data): Map<string, Item> {
  const out = new Map<string, Item>()
  const put = (i: Item) => out.set(keyOf(i), i)
  d.sectors.forEach((s, pos) => {
    let it = sectorCache.get(s)
    if (!it || it.data.pos !== pos) sectorCache.set(s, (it = { kind: 'sector', id: s.k, data: { name: s.name, c: s.c, tpl: s.tpl, pos } }))
    put(it)
  })
  for (const i of d.ideas) {
    let it = ideaCache.get(i)
    if (!it) ideaCache.set(i, (it = { kind: 'idea', id: String(i.id), data: { s: i.s, t: i.t, auto: i.auto, links: i.links, strokes: i.strokes, bg: i.bg, paper: i.paper } }))
    put(it)
    for (const b of i.blocks) {
      const id = i.id + ':' + b.id
      let bt = blockCache.get(b)
      if (!bt || bt.id !== id) {
        // The measured height belongs to the device (fonts and zoom differ), so it does not travel.
        const { h: _h, ...rest } = b
        blockCache.set(b, (bt = { kind: 'block', id, data: rest }))
      }
      put(bt)
    }
  }
  return out
}

/** JSON with object keys in a fixed order: the server's jsonb column does not keep the order they were sent in. */
export function canon(x: unknown): string {
  if (Array.isArray(x)) return '[' + x.map((v) => canon(v === undefined ? null : v)).join(',') + ']'
  if (typeof x === 'object' && x !== null) {
    const o = x as Record<string, unknown>
    return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}'
  }
  return JSON.stringify(x) ?? 'null'
}

const same = (a: Item | undefined, b: Item | undefined) =>
  a === b || (!!a && !!b && !!a.deleted === !!b.deleted && (a.data === b.data || canon(a.data) === canon(b.data)))

/** Keys that were added, removed or changed between two flattened states. */
export function diff(a: Map<string, Item>, b: Map<string, Item>): string[] {
  const out: string[] = []
  for (const [k, v] of b) if (!same(a.get(k), v)) out.push(k)
  for (const k of a.keys()) if (!b.has(k)) out.push(k)
  return out
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Puts items back together as notes. Anything deleted, malformed or orphaned is left out; heights are per device. */
export function rebuild(items: Iterable<Item>, heights?: Map<string, number>): Data {
  const sectors: (Sector & { pos: number })[] = []
  const ideas = new Map<number, Idea>()
  const blocks: { idea: number; key: string; b: Block }[] = []
  for (const it of items) {
    if (it.deleted || !isObj(it.data)) continue
    const d = it.data
    if (it.kind === 'sector') {
      if (typeof d.name !== 'string') continue
      sectors.push({ ...(d as unknown as Sector), k: it.id, pos: typeof d.pos === 'number' ? d.pos : 1e9 })
    } else if (it.kind === 'idea') {
      const id = Number(it.id)
      if (!Number.isSafeInteger(id) || typeof d.s !== 'string') continue
      ideas.set(id, { ...(d as unknown as Idea), id, blocks: [] })
    } else if (it.kind === 'block') {
      const [idea, id] = it.id.split(':').map(Number)
      if (!Number.isSafeInteger(idea) || !Number.isSafeInteger(id) || typeof d.type !== 'string') continue
      blocks.push({ idea, key: keyOf(it), b: { ...(d as unknown as Block), id } })
    }
  }
  for (const { idea, key, b } of blocks.sort((x, y) => x.b.id - y.b.id)) {
    const h = heights?.get(key)
    ideas.get(idea)?.blocks.push(h ? { ...b, h } : b)
  }
  sectors.sort((a, b) => a.pos - b.pos || a.k.localeCompare(b.k))
  const data: Data = {
    sectors: sectors.length ? sectors.map(({ pos: _pos, ...s }) => s) : sampleData().sectors,
    ideas: [...ideas.values()].sort((a, b) => a.id - b.id),
  }
  return repairData(data)
}
