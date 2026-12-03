import type { Stroke } from '../model/types'
import { eraseAt, strokePath, strokeSegments } from './ink'

const line = (): Stroke => ({ p: Array.from({ length: 21 }, (_, k) => [k * 5, 0] as [number, number]), c: 'ink', s: 2 })

test('erasing the middle of a stroke splits it in two', () => {
  const out = eraseAt([line()], [50, 0], 11)!
  expect(out).toHaveLength(2)
  for (const s of out) for (const q of s.p) expect(Math.abs(q[0] - 50)).toBeGreaterThanOrEqual(11)
  expect(out[0].c).toBe('ink')
})

test('erasing away from every stroke changes nothing', () => {
  expect(eraseAt([line()], [50, 200], 11)).toBeNull()
})

test('erasing between two far-apart points still cuts the stroke', () => {
  const s: Stroke = { p: [[0, 0], [100, 0], [200, 0], [300, 0]], c: 'red', s: 2 }
  const out = eraseAt([s], [150, 0], 11)!
  expect(out.map((x) => x.p.length)).toEqual([2, 2])
})

test('a single dot is removed when hit', () => {
  expect(eraseAt([{ p: [[5, 5]], c: 'ink', s: 2 }], [5, 5], 11)).toEqual([])
})

test('a stroke without pressure is one path of its own width', () => {
  const segs = strokeSegments({ p: [[0, 0], [10, 0], [20, 5]], c: 'ink', s: 2.6 })
  expect(segs).toHaveLength(1)
  expect(segs[0].width).toBe(2.6)
  expect(segs[0].d).toBe(strokePath([[0, 0], [10, 0], [20, 5]]))
})

test('pen pressure sets the width of each segment', () => {
  const segs = strokeSegments({ p: [[0, 0, 0.5], [10, 0, 0.5], [20, 0, 1]], c: 'ink', s: 2 })
  expect(segs).toHaveLength(2)
  expect(segs[0].width).toBeCloseTo(2, 5)
  expect(segs[1].width).toBeCloseTo(2 * (0.35 + 1.3 * 0.75), 5)
})

test('a dot still draws something', () => {
  expect(strokePath([[3, 4]])).toBe('M3 4 L3.1 4')
})
