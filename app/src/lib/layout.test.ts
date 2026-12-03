import { makeBlock } from '../model/templates'
import { findFreeSpot, masonry, resize } from './layout'

test('masonry fills the shortest column, leftmost on ties', () => {
  const blocks = [1, 2, 3, 4, 5].map((n) => makeBlock(n, 'text', 't'))
  const at = masonry(blocks, [100, 50, 50, 50, 10])
  expect(at.map((p) => p.x)).toEqual([24, 330, 636, 942, 330])
  expect(at.map((p) => p.y)).toEqual([92, 92, 92, 92, 176])
})

const view = { x: 0, y: 0, w: 1000, h: 700 }

test('findFreeSpot on an empty note is inside the view below the title', () => {
  const p = findFreeSpot([], view, 246)
  expect(p.y).toBeGreaterThanOrEqual(96)
  expect(p.x).toBeGreaterThanOrEqual(0)
  expect(p.x + 246).toBeLessThanOrEqual(1000)
  expect(p.y).toBeLessThan(700)
})

test('findFreeSpot avoids existing blocks', () => {
  const b = makeBlock(1, 'text', 't', [], 'y', { x: 24, y: 96, w: 246, h: 120 })
  const p = findFreeSpot([b], view, 246)
  const overlaps = p.x < 24 + 246 + 16 && p.x + 246 + 16 > 24 && p.y < 96 + 120 + 16 && p.y + 190 > 96
  expect(overlaps).toBe(false)
})

test('findFreeSpot goes below the lowest block when the view is covered', () => {
  const b = makeBlock(1, 'text', 't', [], 'y', { x: 0, y: 0, w: 1400, h: 900 })
  expect(findFreeSpot([b], view, 246)).toEqual({ x: 24, y: 930 })
})

const start = { x: 100, y: 100, w: 200, h: 80, fs: 1, mh: 40 }

test('a corner scales width, text size and minimum height together', () => {
  expect(resize(start, 'se', 100, 0)).toMatchObject({ w: 300, fs: 1.5, mh: 60, anchorRight: false, anchorBottom: false })
})

test('corner scaling is limited to 0.4x–4x', () => {
  expect(resize(start, 'se', 5000, 0).w).toBe(800)
  expect(resize(start, 'se', -5000, 0).w).toBe(80)
})

test('a side edge changes width only, within 110–1400', () => {
  expect(resize(start, 'e', -500, 0)).toMatchObject({ w: 110, fs: 1, mh: 40 })
  expect(resize(start, 'w', -100, 0)).toMatchObject({ w: 300, anchorRight: true })
})

test('top and bottom edges set the minimum height', () => {
  expect(resize(start, 's', 0, 50)).toMatchObject({ w: 200, mh: 130, anchorBottom: false })
  expect(resize(start, 'n', 0, -50)).toMatchObject({ mh: 130, anchorBottom: true })
  expect(resize(start, 's', 0, -500).mh).toBe(0)
})

test('the top-left corner keeps the opposite corner in place', () => {
  expect(resize(start, 'nw', -100, 0)).toMatchObject({ w: 300, anchorRight: true, anchorBottom: true })
})
