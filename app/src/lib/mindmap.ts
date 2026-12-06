import { TYPES } from '../model/templates'
import type { Block, ColorKey, Idea } from '../model/types'
import { calc } from './calc'
import { chartRows } from './chart'
import { plain } from './richText'
import { formatNum } from './table'
import { safeUrl } from './url'

/** The short lines a block contributes to the mind map. */
export function twigs(b: Block): string[] {
  const L = b.lines ?? []
  if (b.type === 'chart') return chartRows(b.rows).map((r) => r[0] + ': ' + formatNum(r[1]))
  if (b.type === 'table') {
    return (b.cells ?? [])
      .slice(1)
      .map((r) => r.filter((c) => String(c).trim()).join(' · '))
      .filter(Boolean)
  }
  if (b.type === 'math') {
    return L.map((x) => {
      const v = calc(x)
      return v === null ? x : x + ' = ' + formatNum(v)
    })
  }
  if (b.type === 'image') return L.length ? L : b.src ? ['사진'] : []
  if (b.type === 'link') {
    const u = safeUrl(L[0])
    return u ? [u.hostname.replace(/^www\./, ''), ...L.slice(1)] : L
  }
  return L.map(plain)
}

/** Left, top, width and text of a node on the map. */
export interface MapNode {
  x: number
  y: number
  w: number
  text: string
}
export type MapBranch = MapNode & { id: number; c: ColorKey; side: 1 | -1 }
export type MapLeaf = MapNode & { align: 'left' | 'right' }
export interface MapLayout {
  w: number
  h: number
  centre: MapNode
  branches: MapBranch[]
  leaves: MapLeaf[]
  paths: { d: string; width: number }[]
  /** The connections drawn between blocks on the note: a curve from a to b and an arrowhead at b. */
  links: { a: number; b: number; d: string; head: string }[]
}

const ROW = 30
const BRANCH_W = 180
const LEAF_W = 260
const GAP1 = 70
const GAP2 = 34

/** Draws a note as a tree: title in the middle, a branch per block, a leaf per line. */
export function layoutMap(idea: Idea): MapLayout {
  const br = idea.blocks.map((b) => ({ b, tw: twigs(b).slice(0, 7) }))
  const half = Math.ceil(br.length / 2)
  const sides: [typeof br, 1 | -1][] = [
    [br.slice(0, half), 1],
    [br.slice(half), -1],
  ]
  const bh = (x: (typeof br)[number]) => Math.max(1, x.tw.length) * ROW + 18
  const hs = (l: typeof br) => l.reduce((a, x) => a + bh(x), 0)
  const cw = Math.min(380, Math.max(170, idea.t.length * 27 + 40))
  const H = Math.max(hs(sides[0][0]), hs(sides[1][0]), 140) + 80
  const W = cw + 2 * (GAP1 + BRANCH_W + GAP2 + LEAF_W) + 48
  const cx = W / 2
  const cy = H / 2
  const out: MapLayout = {
    w: W,
    h: H,
    centre: { x: cx - cw / 2, y: cy - 32, w: cw, text: idea.t },
    branches: [],
    leaves: [],
    paths: [],
    links: [],
  }
  for (const [list, d] of sides) {
    let y = cy - hs(list) / 2
    for (const x of list) {
      const h = bh(x)
      const by = y + h / 2
      const bx = d > 0 ? cx + cw / 2 + GAP1 : cx - cw / 2 - GAP1 - BRANCH_W
      const x0 = cx + (d * cw) / 2
      const x1 = d > 0 ? bx : bx + BRANCH_W
      const mx = (x0 + x1) / 2
      out.paths.push({ d: `M${x0} ${cy}C${mx} ${cy} ${mx} ${by} ${x1} ${by}`, width: 3 })
      out.branches.push({ x: bx, y: by - 17, w: BRANCH_W, text: x.b.title.trim() || plain(x.b.lines.find((l) => l.trim()) ?? '') || TYPES[x.b.type].name, id: x.b.id, c: x.b.c, side: d })
      x.tw.forEach((t, j) => {
        const ty = y + 9 + ROW * (j + 0.5) + (h - 18 - x.tw.length * ROW) / 2
        const tx = d > 0 ? bx + BRANCH_W + GAP2 : bx - GAP2 - LEAF_W
        const a = d > 0 ? bx + BRANCH_W : bx
        const e = d > 0 ? tx : tx + LEAF_W
        const m = (a + e) / 2
        out.paths.push({ d: `M${a} ${by}C${m} ${by} ${m} ${ty + 12} ${e} ${ty + 12}`, width: 1.8 })
        out.leaves.push({ x: tx, y: ty - 13, w: LEAF_W, text: t, align: d > 0 ? 'left' : 'right' })
      })
      y += h
    }
  }
  // Connections run between the inner edges of the two branches, bowing towards the middle where there is room.
  const at = new Map(out.branches.map((b) => [b.id, b]))
  for (const l of idea.links) {
    const [a, b] = [at.get(l.a), at.get(l.b)]
    if (!a || !b) continue
    const edge = (n: MapBranch) => (n.side > 0 ? n.x : n.x + n.w)
    const [ax, ay, bx, by] = [edge(a), a.y + 24, edge(b), b.y + 24]
    const bow = a.side === b.side ? Math.min(GAP1 - 10, 26 + Math.abs(by - ay) * 0.15) : cw / 2 + GAP1
    out.links.push({
      a: l.a,
      b: l.b,
      d: `M${ax} ${ay}C${ax - a.side * bow} ${ay} ${bx - b.side * bow} ${by} ${bx} ${by}`,
      head: `M${bx - b.side * 9} ${by - 6}L${bx} ${by}L${bx - b.side * 9} ${by + 6}`,
    })
  }
  return out
}
