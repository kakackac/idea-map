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

test('blocks connected on the note are joined on the map too, arrow at the far end', () => {
  const i = idea(4)
  i.links = [{ a: 1, b: 2 }, { a: 2, b: 4 }, { a: 1, b: 99 }]
  const m = layoutMap(i)
  expect(m.links.map((l) => [l.a, l.b])).toEqual([[1, 2], [2, 4]])
  const at = (id: number) => m.branches.find((b) => b.id === id)!
  for (const l of m.links) {
    // Each one runs from the inner edge of one branch to the inner edge of the other.
    const [a, b] = [at(l.a), at(l.b)]
    const nums = l.d.match(/-?[\d.]+/g)!.map(Number)
    expect(nums[0]).toBe(a.side > 0 ? a.x : a.x + a.w)
    expect(nums[nums.length - 2]).toBe(b.side > 0 ? b.x : b.x + b.w)
    expect(l.head).toMatch(/^M/)
  }
  // The tree itself is unchanged.
  expect(m.paths).toHaveLength(m.branches.length + m.leaves.length)
})

test('a note without connections has none on the map', () => {
  expect(layoutMap(idea(3)).links).toEqual([])
})
