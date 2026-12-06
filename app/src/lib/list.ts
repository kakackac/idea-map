import type { Block, ListStyle } from '../model/types'

export const LIST_STYLES: ListStyle[] = ['none', 'dot', 'num', 'dash', 'check']

/** What stands in front of a memo's lines. Memos from before there was a choice have dots, or none if they said so. */
export function listOf(b: Pick<Block, 'list' | 'bullets'>): ListStyle {
  return b.list && LIST_STYLES.includes(b.list) ? b.list : b.bullets === false ? 'none' : 'dot'
}

/** The ticks for edited checklist lines: a line keeps its tick wherever it moved, as long as its text is the same. */
export function remapChecks(oldLines: string[], oldChecks: boolean[] | undefined, newLines: string[]): boolean[] {
  const left = oldLines.map((text, k) => ({ text, on: !!oldChecks?.[k] }))
  return newLines.map((text) => {
    const at = left.findIndex((l) => l.text === text)
    return at < 0 ? false : left.splice(at, 1)[0].on
  })
}
