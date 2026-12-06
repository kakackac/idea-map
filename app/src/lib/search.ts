import { TYPES } from '../model/templates'
import type { Block, Data } from '../model/types'
import { plain } from './richText'

export interface Hit {
  ideaId: number
  sector: string
  /** The note's title. */
  idea: string
  /** The block the words are in; null when they are in the note's own title. */
  blockId: number | null
  /** Where in the note: the block's title, or what kind of block it is. */
  where: string
  /** The line that matched, without highlight markers. */
  text: string
}

/** Everything written in a block, title first, one piece per line, cell or row. */
function pieces(b: Block): string[] {
  return [
    b.title,
    b.name ?? '',
    ...b.lines.map(plain),
    ...(b.cells ?? []).flat(),
    ...(b.rows ?? []).map((r) => r.join(' ')),
  ]
}

/** Notes and blocks containing the words, in note order: at most one hit per block. Handwriting is not text, so it is not searched. */
export function searchNotes(d: Data, query: string, limit = 50): Hit[] {
  const q = query.trim().toLowerCase()
  const out: Hit[] = []
  if (!q) return out
  const has = (s: string) => s.toLowerCase().includes(q)
  for (const i of d.ideas) {
    const base = { ideaId: i.id, sector: i.s, idea: i.t }
    if (has(i.t)) out.push({ ...base, blockId: null, where: '노트 제목', text: i.t })
    for (const b of i.blocks) {
      if (out.length >= limit) return out.slice(0, limit)
      const text = pieces(b).find((s) => s && has(s))
      if (text != null) out.push({ ...base, blockId: b.id, where: b.title.trim() || TYPES[b.type].name, text })
    }
    if (out.length >= limit) return out.slice(0, limit)
  }
  return out
}
