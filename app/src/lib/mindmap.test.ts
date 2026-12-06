import { sampleData } from '../model/sample'
import { makeBlock } from '../model/templates'
import type { Idea } from '../model/types'
import { layoutMap, twigs } from './mindmap'

test('twigs of a memo are its lines without markers', () => {
  expect(twigs(makeBlock(1, 'text', 't', ['__a__', '==b==']))).toEqual(['a', 'b'])
})

test('twigs of a chart are name: number', () => {
  expect(twigs(makeBlock(1, 'chart', 't', [], 'y', { rows: [['A', '3']] }))).toEqual(['A: 3'])
})

test('twigs of a table are its body rows', () => {
  expect(twigs(makeBlock(1, 'table', 't', [], 'y', { cells: [['h1', 'h2'], ['x', 'y'], ['', '']] }))).toEqual(['x · y'])
})

test('twigs of a link show the site name', () => {
  expect(twigs(makeBlock(1, 'link', 't', ['https://www.a.com/z', '메모']))).toEqual(['a.com', '메모'])
})

test('twigs of a calculation include the answer', () => {
  expect(twigs(makeBlock(1, 'math', 't', ['2*3', '메모']))).toEqual(['2*3 = 6', '메모'])
})

const idea = (n: number): Idea => ({
  id: 1,
  s: 'dev',
  t: '제목',
  blocks: Array.from({ length: n }, (_, k) => makeBlock(k + 1, 'text', 'b' + k, ['x', 'y'])),
  links: [],
  strokes: [],
})

test('the first half of the blocks branch right, the rest left', () => {
  const m = layoutMap(idea(4))
  expect(m.branches.map((b) => b.side)).toEqual([1, 1, -1, -1])
  expect(m.paths).toHaveLength(m.branches.length + m.leaves.length)
  expect(m.leaves).toHaveLength(8)
  for (const b of m.branches) expect(b.side > 0 ? b.x > m.centre.x : b.x < m.centre.x).toBe(true)
})

test('a branch shows at most seven leaves', () => {
  const i = idea(1)
  i.blocks[0].lines = Array.from({ length: 12 }, (_, k) => 'l' + k)
  expect(layoutMap(i).leaves).toHaveLength(7)
})

test('an idea with no blocks is just the centre', () => {
  const m = layoutMap(idea(0))
  expect(m.branches).toHaveLength(0)
  expect(m.centre.text).toBe('제목')
  expect(m.h).toBeGreaterThan(0)
})

test('the sample puzzle game has one branch per block', () => {
  const g = sampleData().ideas[0]
  expect(layoutMap(g).branches.map((b) => b.text)).toEqual(g.blocks.map((b) => b.title))
})

test('a block without a title is named after its first line on the map', () => {
  const d = sampleData()
  const idea: Idea = { ...d.ideas[0], blocks: [{ ...makeBlock(1, 'text', '', ['==첫 줄==', '둘째']) }, makeBlock(2, 'image', '', [])] }
  expect(layoutMap(idea).branches.map((b) => b.text)).toEqual(['첫 줄', '사진'])
})

const node = (m: ReturnType<typeof layoutMap>, id: number) => m.branches.find((b) => b.id === id)!

test('a block connected from another hangs under it on the map, one step further out each time', () => {
  const i = idea(4)
  i.links = [{ a: 1, b: 2 }, { a: 2, b: 4 }]
  const m = layoutMap(i)
  expect(m.branches.map((b) => [b.id, b.parent, b.depth])).toEqual([[1, null, 0], [2, 1, 1], [3, null, 0], [4, 2, 2]])
  // The whole chain stays on its root's side, each child further from the middle and lower than its parent.
  const mid = m.centre.x + m.centre.w / 2
  for (const [p, c] of [[1, 2], [2, 4]]) {
    expect(node(m, c).side).toBe(node(m, p).side)
    expect(Math.abs(node(m, c).x + node(m, c).w / 2 - mid)).toBeGreaterThan(Math.abs(node(m, p).x + node(m, p).w / 2 - mid))
    expect(node(m, c).y).toBeGreaterThan(node(m, p).y)
  }
  // Every branch has exactly one line coming in (from the middle or from its parent), every leaf one.
  expect(m.paths).toHaveLength(m.branches.length + m.leaves.length)
  expect(m.links).toEqual([])
  expect(m.w).toBeGreaterThan(layoutMap(idea(4)).w)
})

test('nothing on the map sits on top of anything else, however the blocks are connected', () => {
  const i = idea(6)
  i.links = [{ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 3, b: 4 }, { a: 5, b: 6 }]
  const m = layoutMap(i)
  const boxes = [...m.branches.map((b) => ({ ...b, h: 34 })), ...m.leaves.map((l) => ({ ...l, h: 26 }))]
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++) {
      const [p, q] = [boxes[a], boxes[b]]
      const apart = p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y
      expect(apart, `${p.text} / ${q.text}`).toBe(true)
    }
  for (const b of boxes) expect(b.x >= 0 && b.x + b.w <= m.w && b.y >= 0 && b.y + b.h <= m.h, b.text).toBe(true)
})

test('a block can hang under one parent only: a second connection into it, or one that would go round in a circle, stays a dashed arrow', () => {
  const i = idea(4)
  i.links = [{ a: 1, b: 3 }, { a: 2, b: 3 }, { a: 3, b: 4 }, { a: 4, b: 1 }, { a: 1, b: 99 }]
  const m = layoutMap(i)
  expect(node(m, 3).parent).toBe(1)
  expect(node(m, 4).parent).toBe(3)
  expect(node(m, 1).parent).toBeNull()
  expect(m.links.map((l) => [l.a, l.b])).toEqual([[2, 3], [4, 1]])
  for (const l of m.links) expect(l.head).toMatch(/^M/)
})

test('a note without connections has none on the map', () => {
  expect(layoutMap(idea(3)).links).toEqual([])
  expect(layoutMap(idea(3)).branches.every((b) => b.depth === 0 && b.parent === null)).toBe(true)
})
