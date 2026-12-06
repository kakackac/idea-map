import { GROUP_NAMES, NOTE_TEMPLATES, blocksFromNoteTemplate, noteFromTemplate, templatesFor } from './noteTemplates'
import { TEMPLATES } from './templates'
import type { TemplateKey } from './types'

test('every kind of sector has several templates to choose from, each with its own key', () => {
  for (const g of Object.keys(TEMPLATES) as TemplateKey[]) expect(NOTE_TEMPLATES.filter((t) => t.group === g).length).toBe(6)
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

test('a sector is offered the templates of its own kind, its usual one first', () => {
  const fit = templatesFor('study')
  expect(fit).toHaveLength(6)
  expect(fit.every((t) => t.group === 'study')).toBe(true)
  expect(fit[0].k).toBe('study')
})

test('an unknown template makes nothing', () => {
  expect(blocksFromNoteTemplate('nope', () => 1)).toBeNull()
})

test('beyond the plain question sets, a template comes filled in: several blocks, lines to complete, and more than memos', () => {
  for (const t of NOTE_TEMPLATES.filter((x) => x.k.includes('-'))) {
    let n = 0
    const blocks = blocksFromNoteTemplate(t.k, () => ++n)!
    expect(blocks.length, t.k).toBeGreaterThanOrEqual(5)
    // Something other than an empty memo: a table, sum, chart, checklist, numbered steps or lines already started.
    const rich = blocks.filter((b) => b.type !== 'text' || b.list === 'check' || b.list === 'num' || b.lines.length > 0)
    expect(rich.length, t.k).toBeGreaterThanOrEqual(3)
    for (const b of blocks) if (b.type === 'text' && !b.lines.length) expect(b.hint, t.k + ' ' + b.title).toBeTruthy()
  }
})

test('a template can connect its blocks, and the arrows point at blocks it made', () => {
  let n = 100
  const note = noteFromTemplate('biz-lean', () => ++n)!
  expect(note.links.length).toBeGreaterThan(0)
  const ids = new Set(note.blocks.map((b) => b.id))
  for (const l of note.links) {
    expect(ids.has(l.a) && ids.has(l.b)).toBe(true)
    expect(l.a).not.toBe(l.b)
  }
  expect(noteFromTemplate('nope', () => 1)).toBeNull()
})

test('no template connects a block that is not there', () => {
  for (const t of NOTE_TEMPLATES) for (const [a, b] of t.links ?? []) expect(a < t.parts.length && b < t.parts.length && a !== b, t.k).toBe(true)
})
