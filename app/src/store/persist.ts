import { sampleData } from '../model/sample'
import { DEFAULT_WIDTH, SECTOR_COLORS, TEMPLATES } from '../model/templates'
import type { Block, Data, Idea, Sector } from '../model/types'

export const KEY = 'idea-map-v1'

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

/** Fills in anything an older or partly written copy may lack, so the rest of the app can rely on the shape. */
function repair(d: Data): Data {
  const sectors: Sector[] = d.sectors.map((s, k) => ({
    ...s,
    c: typeof s.c === 'string' ? s.c : SECTOR_COLORS[k % SECTOR_COLORS.length],
    tpl: s.tpl in TEMPLATES ? s.tpl : 'plan',
  }))
  const ideas: Idea[] = d.ideas.map((i) => ({
    ...i,
    t: typeof i.t === 'string' ? i.t : '',
    links: Array.isArray(i.links) ? i.links : [],
    strokes: Array.isArray(i.strokes) ? i.strokes.filter((s) => isObj(s) && Array.isArray(s.p) && s.p.length) : [],
    blocks: i.blocks.map(
      (b): Block => ({
        ...b,
        title: typeof b.title === 'string' ? b.title : '',
        lines: Array.isArray(b.lines) ? b.lines.map(String) : [],
        c: b.c ?? 'y',
        x: typeof b.x === 'number' ? b.x : null,
        y: typeof b.y === 'number' ? b.y : null,
        w: typeof b.w === 'number' && b.w > 0 ? b.w : DEFAULT_WIDTH,
      }),
    ),
  }))
  return { sectors, ideas }
}

export function load(): { data: Data; recovered: boolean } {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (isData(parsed)) return { data: repair(parsed), recovered: false }
  } catch {
    // unreadable storage or broken JSON: fall through to the sample
  }
  return { data: sampleData(), recovered: true }
}

export function save(data: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ sectors: data.sectors, ideas: data.ideas }))
    return true
  } catch {
    return false
  }
}
