import { GROUP_NAMES, NOTE_TEMPLATES, blocksFromNoteTemplate, templatesFor } from './noteTemplates'
import { TEMPLATES } from './templates'
import type { TemplateKey } from './types'

test('every kind of sector has several templates to choose from, each with its own key', () => {
  for (const g of Object.keys(TEMPLATES) as TemplateKey[]) expect(NOTE_TEMPLATES.filter((t) => t.group === g).length).toBeGreaterThanOrEqual(4)
  expect(new Set(NOTE_TEMPLATES.map((t) => t.k)).size).toBe(NOTE_TEMPLATES.length)
  expect(Object.keys(GROUP_NAMES)).toHaveLength(7)
})

test('the template a sector already used is still there under the same key', () => {
  let n = 0
  expect(blocksFromNoteTemplate('dev', () => ++n)!.map((b) => b.title)).toEqual(TEMPLATES.dev.secs.map((s) => s[0]))
})

test('every template makes blocks that can be shown: titles, colours, and what tables, lists and sums need', () => {
  for (const t of NOTE_TEMPLATES) {
    let n = 0
    const blocks = blocksFromNoteTemplate(t.k, () => ++n)!
    expect(blocks.length).toBeGreaterThan(0)
    expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length)
    for (const b of blocks) {
      expect(b.title).toBeTruthy()
      if (b.type === 'table') {
        expect(b.cells!.length).toBeGreaterThan(1)
        // Wider than a memo, but still inside one column of a new note's first layout.
        expect(b.w).toBe(290)
      }
      if (b.type === 'chart') expect(b.rows!.length).toBeGreaterThan(0)
      if (b.list === 'check') expect(b.lines.length).toBeGreaterThan(0)
    }
  }
})

test('a template is more than memos: the game plan has a table, the launch list has tick boxes', () => {
  let n = 0
  expect(blocksFromNoteTemplate('dev-game', () => ++n)!.some((b) => b.type === 'table')).toBe(true)
  expect(blocksFromNoteTemplate('dev-launch', () => ++n)!.some((b) => b.list === 'check')).toBe(true)
})

test('templates for a sector come first, the rest after, grouped', () => {
  const { fit, rest } = templatesFor('study')
  expect(fit.every((t) => t.group === 'study')).toBe(true)
  expect(fit[0].k).toBe('study')
  expect(rest.some((t) => t.group === 'dev')).toBe(true)
  expect(rest.some((t) => t.group === 'study')).toBe(false)
})

test('an unknown template makes nothing', () => {
  expect(blocksFromNoteTemplate('nope', () => 1)).toBeNull()
})
