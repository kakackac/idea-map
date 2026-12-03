import { makeBlock } from '../model/templates'
import type { Idea } from '../model/types'
import { boxOf, edgePoint, extent, linkPath } from './geometry'

const at = (id: number, x: number, y: number, w = 100, h = 40) => makeBlock(id, 'text', 't', [], 'y', { x, y, w, h })

test('edgePoint leaves a box on the side facing the target', () => {
  expect(edgePoint({ x: 100, y: 100, w: 50, h: 20 }, { x: 300, y: 100 })).toEqual([150, 100])
  expect(edgePoint({ x: 100, y: 100, w: 50, h: 20 }, { x: 100, y: 300 })).toEqual([100, 120])
})

test('boxOf pads the half sizes by 7 and falls back to height 80', () => {
  expect(boxOf(at(1, 0, 0, 100, 40))).toEqual({ x: 50, y: 20, w: 57, h: 27 })
  expect(boxOf(makeBlock(2, 'text', 't', [], 'y', { x: 0, y: 0, w: 100 })).h).toBe(47)
})

test('linkPath starts and ends on the block edges', () => {
  const d = linkPath(at(1, 0, 0), at(2, 400, 0))
  expect(d.startsWith('M107.0 20.0 Q')).toBe(true)
  expect(d.endsWith(' 393.0 20.0')).toBe(true)
})

test('extent of an empty idea is the minimum sheet', () => {
  const idea: Idea = { id: 1, s: 'dev', t: 't', blocks: [], links: [], strokes: [] }
  expect(extent(idea)).toEqual({ w: 724, h: 324 })
})

test('extent covers blocks and strokes', () => {
  const idea: Idea = { id: 1, s: 'dev', t: 't', blocks: [at(1, 900, 100, 200, 50)], links: [], strokes: [{ p: [[10, 800]], c: 'ink', s: 2 }] }
  expect(extent(idea)).toEqual({ w: 1124, h: 824 })
})
