import type { Stroke } from '../model/types'
import { bounds, eraseAt, eraseStrokes, inkColor, lassoPick, moveStrokes, shapePoints, strokeAt, strokeLook, strokePath, strokeSegments } from './ink'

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

test('a straight line is its two ends', () => {
  expect(shapePoints('line', [0, 0], [30, 40])).toEqual([[0, 0], [30, 40]])
})

test('a rectangle goes round its four corners and closes', () => {
  expect(shapePoints('rect', [10, 10], [110, 60])).toEqual([[10, 10], [110, 10], [110, 60], [10, 60], [10, 10]])
})

test('an oval fits the box that was dragged and closes on itself', () => {
  const p = shapePoints('oval', [0, 0], [200, 100])
  expect(p.length).toBeGreaterThan(24)
  expect(p[0]).toEqual(p[p.length - 1])
  expect(Math.min(...p.map((q) => q[0]))).toBeCloseTo(0, 0)
  expect(Math.max(...p.map((q) => q[0]))).toBeCloseTo(200, 0)
  expect(Math.max(...p.map((q) => q[1]))).toBeCloseTo(100, 0)
})

test('an arrow is a line with a head at the far end', () => {
  const p = shapePoints('arrow', [0, 0], [100, 0])
  expect(p).toHaveLength(5)
  expect(p[1]).toEqual([100, 0])
  expect(p[3]).toEqual([100, 0])
  // The two barbs sit behind the tip, one on each side.
  expect(p[2][0]).toBeLessThan(100)
  expect(p[2][1] * p[4][1]).toBeLessThan(0)
})

test('a shape is drawn with straight edges, not smoothed', () => {
  const [seg] = strokeSegments({ p: shapePoints('rect', [0, 0], [50, 50]), c: 'ink', s: 2, sh: true })
  expect(seg.d).toBe('M0 0 L50 0 L50 50 L0 50 L0 0')
})

test('a highlighter keeps one even width, whatever the pen pressure', () => {
  const segs = strokeSegments({ p: [[0, 0, 0.2], [10, 0, 0.9], [20, 0, 1]], c: '#facc15', s: 16, t: 'hl' })
  expect(segs).toHaveLength(1)
  expect(segs[0].width).toBe(16)
})

test('each kind of pen has its own look', () => {
  expect(strokeLook({ p: [[0, 0]], c: 'red', s: 2 })).toEqual({ color: '#ef4444', opacity: 1 })
  expect(strokeLook({ p: [[0, 0]], c: '#123456', s: 2, t: 'hl' })).toEqual({ color: '#123456', opacity: 0.38 })
  expect(strokeLook({ p: [[0, 0]], c: 'ink', s: 2, t: 'pencil' }).opacity).toBeLessThan(1)
})

test('a colour is a named pen or a six-digit hex; anything else is plain ink', () => {
  expect(inkColor('blue')).toBe('#3d7bff')
  expect(inkColor('#A1b2C3')).toBe('#A1b2C3')
  expect(inkColor('url(x)')).toBe('var(--ink)')
  expect(inkColor('#12')).toBe('var(--ink)')
})

test('the stroke eraser takes the whole stroke it touches and leaves the rest', () => {
  const far: Stroke = { p: [[0, 100], [100, 100]], c: 'ink', s: 2 }
  expect(eraseStrokes([line(), far], [50, 3], 11)).toEqual([far])
  expect(eraseStrokes([line(), far], [50, 50], 11)).toBeNull()
})

test('a lasso picks the strokes that lie inside it', () => {
  const inside: Stroke = { p: [[20, 20], [40, 40]], c: 'ink', s: 2 }
  const outside: Stroke = { p: [[200, 200], [240, 240]], c: 'ink', s: 2 }
  const crossing: Stroke = { p: [[50, 50], [300, 50], [400, 50], [500, 50]], c: 'ink', s: 2 }
  const loop: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]]
  expect(lassoPick([outside, inside, crossing], loop)).toEqual([1])
})

test('a tap finds the topmost stroke under it', () => {
  const a: Stroke = { p: [[0, 0], [100, 0]], c: 'ink', s: 2 }
  const b: Stroke = { p: [[50, -50], [50, 50]], c: 'red', s: 2 }
  expect(strokeAt([a, b], [50, 1], 8)).toBe(1)
  expect(strokeAt([a, b], [10, 1], 8)).toBe(0)
  expect(strokeAt([a, b], [10, 40], 8)).toBe(-1)
})

test('moving picked strokes shifts only those, keeping pen pressure', () => {
  const a: Stroke = { p: [[0, 0, 0.5], [10, 0]], c: 'ink', s: 2 }
  const b: Stroke = { p: [[5, 5]], c: 'ink', s: 2 }
  const out = moveStrokes([a, b], [0], 3, 4)
  expect(out[0].p).toEqual([[3, 4, 0.5], [13, 4]])
  expect(out[1]).toBe(b)
})

test('the box round picked strokes covers them, pen width included', () => {
  const a: Stroke = { p: [[10, 10], [50, 30]], c: 'ink', s: 4 }
  expect(bounds([a], [0])).toEqual({ x: 8, y: 8, w: 44, h: 24 })
  expect(bounds([a], [])).toBeNull()
})
