import { sampleData } from '../model/sample'
import type { Data } from '../model/types'
import { type Item, diff, flatten, keyOf, rebuild } from './items'

const strip = (d: Data): Data => ({ ...d, ideas: d.ideas.map((i) => ({ ...i, blocks: i.blocks.map(({ h: _h, ...b }) => b) })) })

test('flatten then rebuild gives the same notes back', () => {
  const d = sampleData()
  d.ideas[0].blocks[0].h = 120
  d.ideas[0].strokes = [{ p: [[1, 2], [3, 4, 0.5]], c: 'red', s: 2.6 }]
  expect(rebuild(flatten(d).values())).toEqual(strip(d))
})

test('there is one item per sector, idea and block', () => {
  const d = sampleData()
  const m = flatten(d)
  expect(m.size).toBe(d.sectors.length + d.ideas.length + d.ideas.reduce((a, i) => a + i.blocks.length, 0))
  expect(m.get('sector:dev')!.data).toMatchObject({ name: '개발', pos: 2 })
  expect(keyOf({ kind: 'block', id: '1:101' })).toBe('block:1:101')
  expect(m.get('block:1:101')!.data).not.toHaveProperty('h')
})

test('measured heights do not count as a change', () => {
  const a = sampleData()
  const b = sampleData()
  b.ideas[0].blocks[0].h = 300
  expect(diff(flatten(a), flatten(b))).toEqual([])
})

test('editing one block changes only that block', () => {
  const a = sampleData()
  const b = sampleData()
  b.ideas[0].blocks[1].lines = ['바뀜']
  expect(diff(flatten(a), flatten(b))).toEqual([`block:1:${a.ideas[0].blocks[1].id}`])
})

test('removing a block or adding an idea shows up as its key', () => {
  const a = sampleData()
  const b = sampleData()
  const gone = b.ideas[0].blocks.pop()!
  b.ideas.push({ id: 99, s: 'dev', t: 'n', blocks: [], links: [], strokes: [] })
  expect(diff(flatten(a), flatten(b)).sort()).toEqual([`block:1:${gone.id}`, 'idea:99'].sort())
})

test('moving a sector changes only the sectors whose position changed', () => {
  const a = sampleData()
  const b = sampleData()
  ;[b.sectors[0], b.sectors[1]] = [b.sectors[1], b.sectors[0]]
  expect(diff(flatten(a), flatten(b)).sort()).toEqual(['sector:content', 'sector:free'])
})

test('rebuild keeps local heights when given them', () => {
  const d = sampleData()
  const out = rebuild(flatten(d).values(), new Map([['block:1:101', 77]]))
  expect(out.ideas[0].blocks[0].h).toBe(77)
})

test('rebuild drops deleted items, odd blocks and blocks without their idea', () => {
  const items: Item[] = [
    { kind: 'sector', id: 'a', data: { name: 'A', c: '#000', tpl: 'free', pos: 0 } },
    { kind: 'sector', id: 'b', data: { name: 'B', pos: 1 }, deleted: true },
    { kind: 'idea', id: '5', data: { s: 'a', t: 'five', links: [], strokes: [] } },
    { kind: 'idea', id: '6', data: { s: 'a', t: 'six' }, deleted: true },
    { kind: 'block', id: '5:1', data: { id: 1, type: 'text', title: 'ok', lines: [], c: 'y', x: 1, y: 2, w: 246 } },
    { kind: 'block', id: '5:2', data: { id: 2, type: 'hologram' } },
    { kind: 'block', id: '5:3', data: null as unknown as Record<string, unknown> },
    { kind: 'block', id: '6:1', data: { id: 1, type: 'text', title: 'orphan of deleted idea' } },
    { kind: 'block', id: '7:1', data: { id: 1, type: 'text', title: 'orphan' } },
    { kind: 'idea', id: 'not-a-number', data: { s: 'a', t: 'bad id' } },
  ]
  const d = rebuild(items)
  expect(d.sectors.map((s) => s.k)).toEqual(['a'])
  expect(d.ideas.map((i) => i.id)).toEqual([5])
  expect(d.ideas[0].blocks.map((b) => b.title)).toEqual(['ok'])
})

test('with no usable sector the default sectors come back', () => {
  expect(rebuild([]).sectors.map((s) => s.name)).toEqual(['자유', '컨텐츠', '개발', '창업', '예술'])
  expect(rebuild([]).ideas).toEqual([])
})

test('ideas and blocks are ordered by id, sectors by position', () => {
  const d = sampleData()
  const shuffled = [...flatten(d).values()].reverse()
  const out = rebuild(shuffled)
  expect(out.sectors.map((s) => s.k)).toEqual(d.sectors.map((s) => s.k))
  expect(out.ideas.map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6])
  expect(out.ideas[0].blocks.map((b) => b.id)).toEqual(d.ideas[0].blocks.map((b) => b.id))
})

test('the same data with its fields in another order is not a change', () => {
  const a = flatten(sampleData())
  const b = new Map([...a].map(([k, v]) => [k, { ...v, data: Object.fromEntries(Object.entries(v.data).reverse()) }]))
  expect(diff(a, b)).toEqual([])
})

test('a note’s paper travels with the note', () => {
  const d = sampleData()
  d.ideas[0] = { ...d.ideas[0], bg: 'dots', paper: 'pink' }
  const back = rebuild(flatten(d).values())
  expect(back.ideas[0]).toMatchObject({ bg: 'dots', paper: 'pink' })
  expect(flatten(sampleData()).get('idea:1')!.data).not.toHaveProperty('bg', expect.anything())
})
