import { sampleData } from '../model/sample'
import { DEFAULT_WIDTH, SECTOR_COLORS, TEMPLATES } from '../model/templates'
import { HEX } from '../lib/ink'
import type { Block, Data, Idea, Sector, Stroke } from '../model/types'

export const KEY = 'idea-map-v1'
export const BACKUP_KEY = 'idea-map-v1-backup'

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null

export function isData(x: unknown): x is Data {
  if (!isObj(x) || !Array.isArray(x.sectors) || !Array.isArray(x.ideas) || !x.sectors.length) return false
  if (!x.sectors.every((s) => isObj(s) && typeof s.k === 'string' && typeof s.name === 'string')) return false
  return x.ideas.every(
    (i) =>
      isObj(i) &&
      typeof i.id === 'number' &&
      typeof i.s === 'string' &&
      Array.isArray(i.blocks) &&
      i.blocks.every((b) => isObj(b) && typeof b.id === 'number' && typeof b.type === 'string'),
  )
}

const TYPES_OK = ['text', 'math', 'chart', 'table', 'image', 'link']
const oneOf = <T extends string>(v: unknown, ok: readonly T[]): T | undefined => (ok.includes(v as T) ? (v as T) : undefined)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** A grid of strings as wide as its first row; anything that is not a row is dropped. */
function grid(v: unknown, empty: string[][]): string[][] {
  if (!Array.isArray(v)) return empty
  const rows = v.filter(Array.isArray)
  const n = rows[0]?.length ?? 0
  if (!n) return empty
  return rows.map((r) => Array.from({ length: n }, (_, c) => (r[c] == null ? '' : String(r[c]))))
}

function repairBlock(b: Block): Block | null {
  const type = oneOf(b.type, TYPES_OK as Block['type'][])
  if (!type) return null
  const out: Block = {
    ...b,
    type,
    title: typeof b.title === 'string' ? b.title : '',
    lines: Array.isArray(b.lines) ? b.lines.map(String) : [],
    c: oneOf(b.c, ['y', 'p', 'g', 'b', 'o', 'v']) ?? 'y',
    x: num(b.x) ? b.x : null,
    y: num(b.y) ? b.y : null,
    w: num(b.w) && b.w > 0 ? b.w : DEFAULT_WIDTH,
    h: num(b.h) ? b.h : undefined,
    mh: num(b.mh) ? b.mh : undefined,
    fs: num(b.fs) && b.fs > 0 ? b.fs : undefined,
    ff: oneOf(b.ff, ['hand', 'pen', 'sans']),
    hint: typeof b.hint === 'string' ? b.hint : undefined,
    list: oneOf(b.list, ['none', 'dot', 'num', 'dash', 'check']),
    checks: Array.isArray(b.checks) ? b.checks.map(Boolean) : undefined,
    src: typeof b.src === 'string' && b.src.startsWith('data:image/') ? b.src : undefined,
  }
  if (type === 'table') out.cells = grid(b.cells, [['']])
  if (type === 'chart') {
    out.rows = grid(b.rows, [['', '']]).map((r): [string, string] => [r[0] ?? '', r[1] ?? ''])
    out.kind = oneOf(b.kind, ['bar', 'line', 'pie']) ?? 'bar'
  }
  return out
}

/** Fills in or drops anything an older, partly written or hand-edited copy may hold, so the screens can rely on the shape. */
export function repairData(d: Data): Data {
  const sectors: Sector[] = d.sectors.map((s, k) => ({
    ...s,
    c: typeof s.c === 'string' ? s.c : SECTOR_COLORS[k % SECTOR_COLORS.length],
    tpl: s.tpl in TEMPLATES ? s.tpl : 'plan',
  }))
  const ideas: Idea[] = d.ideas.map((i) => {
    const blocks = i.blocks.map(repairBlock).filter((b): b is Block => b !== null)
    const ids = new Set(blocks.map((b) => b.id))
    const strokes = (Array.isArray(i.strokes) ? i.strokes : [])
      .filter((s) => isObj(s) && Array.isArray(s.p))
      .map((s) => {
        const out: Stroke = {
          p: s.p.filter((q) => Array.isArray(q) && num(q[0]) && num(q[1]) && (q[2] == null || num(q[2]))),
          c: oneOf(s.c, ['ink', 'red', 'blue', 'green']) ?? (typeof s.c === 'string' && HEX.test(s.c) ? s.c : 'ink'),
          s: num(s.s) && s.s > 0 ? s.s : 2.6,
        }
        const t = oneOf(s.t, ['pencil', 'hl'])
        if (t) out.t = t
        if (s.sh === true) out.sh = true
        return out
      })
      .filter((s) => s.p.length)
    const { bg: _bg, paper: _paper, ...rest } = i
    const bg = oneOf(i.bg, ['lines', 'dots', 'plain'])
    const paper = oneOf(i.paper, ['cream', 'mint', 'sky', 'pink', 'gray'])
    return {
      ...rest,
      ...(bg ? { bg } : {}),
      ...(paper ? { paper } : {}),
      t: typeof i.t === 'string' ? i.t : '',
      blocks,
      links: (Array.isArray(i.links) ? i.links : []).filter((l) => isObj(l) && ids.has(l.a) && ids.has(l.b) && l.a !== l.b),
      strokes,
    }
  })
  return { sectors, ideas }
}

/**
 * Reads the notes kept on this device. When there are none, or they cannot be used, the example notes are returned
 * (recovered); unusable notes are first copied to BACKUP_KEY (setAside) so the next save does not destroy them.
 */
export function load(): { data: Data; recovered: boolean; setAside: boolean } {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (isData(parsed)) return { data: repairData(parsed), recovered: false, setAside: false }
  } catch {
    // unreadable storage or broken JSON: fall through to the sample
  }
  let setAside = false
  if (raw) {
    try {
      localStorage.setItem(BACKUP_KEY, raw)
      setAside = true
    } catch {
      // nowhere to keep the copy
    }
  }
  return { data: sampleData(), recovered: true, setAside }
}

/** The notes in storage right now, if they are usable. Used to follow changes made in another tab. */
export function parseStored(raw: string | null): Data | null {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return isData(parsed) ? repairData(parsed) : null
  } catch {
    return null
  }
}

export function save(data: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ sectors: data.sectors, ideas: data.ideas }))
    return true
  } catch {
    return false
  }
}
