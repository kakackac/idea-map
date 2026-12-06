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
/** A block on the map. One connected from another block hangs under it: `parent` is that block, `depth` how many steps out. */
export type MapBranch = MapNode & { id: number; c: ColorKey; side: 1 | -1; parent: number | null; depth: number }
export type MapLeaf = MapNode & { align: 'left' | 'right' }
export interface MapLayout {
  w: number
  h: number
  centre: MapNode
  branches: MapBranch[]
  leaves: MapLeaf[]
  paths: { d: string; width: number }[]
  /** Connections that could not become parent and child (a second way into a block, or a circle): a dashed curve from a to b with an arrowhead at b. */
  links: { a: number; b: number; d: string; head: string }[]
}

const ROW = 30
const BRANCH_W = 180
const LEAF_W = 260
const GAP1 = 70
const GAP2 = 34

interface Twig {
  b: Block
  tw: string[]
  kids: Twig[]
}

/**
 * Draws a note as a tree: title in the middle, a branch per block, a leaf per line.
 * A block connected from another one (a → b) becomes its sub-branch, and so on down the chain.
 */
export function layoutMap(idea: Idea): MapLayout {
  const all = new Map(idea.blocks.map((b): [number, Twig] => [b.id, { b, tw: twigs(b).slice(0, 7), kids: [] }]))
  const parent = new Map<number, number>()
  const loose: { a: number; b: number }[] = []
  for (const l of idea.links) {
    const [a, b] = [all.get(l.a), all.get(l.b)]
    if (!a || !b) continue
    // Would b end up under itself? Walk up from a and see.
    let up: number | undefined = l.a
    while (up !== undefined && up !== l.b) up = parent.get(up)
    if (parent.has(l.b) || up === l.b) loose.push(l)
    else {
      parent.set(l.b, l.a)
      a.kids.push(b)
    }
  }
  const roots = idea.blocks.filter((b) => !parent.has(b.id)).map((b) => all.get(b.id)!)
  const own = (x: Twig) => Math.max(1, x.tw.length) * ROW + 18
  const tall = (x: Twig): number => own(x) + x.kids.reduce((s, k) => s + tall(k), 0)
  const deep = (x: Twig): number => x.kids.reduce((d, k) => Math.max(d, 1 + deep(k)), 0)
  const hs = (l: Twig[]) => l.reduce((a, x) => a + tall(x), 0)
  // The first roots go right until that side holds half of everything; the rest go left.
  const total = hs(roots)
  let cut = 0
  for (let sum = 0; cut < roots.length && sum < total / 2; cut++) sum += tall(roots[cut])
  const sides: [Twig[], 1 | -1][] = [
    [roots.slice(0, cut), 1],
    [roots.slice(cut), -1],
  ]
  const STEP = BRANCH_W + GAP2
  const levels = roots.reduce((d, r) => Math.max(d, deep(r)), 0)
  const cw = Math.min(380, Math.max(170, idea.t.length * 27 + 40))
  const H = Math.max(hs(sides[0][0]), hs(sides[1][0]), 140) + 80
  const W = cw + 2 * (GAP1 + BRANCH_W + GAP2 + LEAF_W + levels * STEP) + 48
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
  /** Puts a block, its lines, then its sub-blocks below them one step further out. `from` is the parent's box, or null for the centre. */
  const place = (x: Twig, d: 1 | -1, depth: number, y: number, from: { x: number; by: number } | null) => {
    const h = own(x)
    const by = y + h / 2
    const bx = d > 0 ? cx + cw / 2 + GAP1 + depth * STEP : cx - cw / 2 - GAP1 - BRANCH_W - depth * STEP
    const x1 = d > 0 ? bx : bx + BRANCH_W
    if (from) {
      // From under the middle of the parent, down and across into the side of the child.
      const px = from.x + BRANCH_W / 2
      out.paths.push({ d: `M${px} ${from.by + 17}Q${px} ${by} ${x1} ${by}`, width: 2.4 })
    } else {
      const x0 = cx + (d * cw) / 2
      const mx = (x0 + x1) / 2
      out.paths.push({ d: `M${x0} ${cy}C${mx} ${cy} ${mx} ${by} ${x1} ${by}`, width: 3 })
    }
    out.branches.push({
      x: bx, y: by - 17, w: BRANCH_W, id: x.b.id, c: x.b.c, side: d, parent: parent.get(x.b.id) ?? null, depth,
      text: x.b.title.trim() || plain(x.b.lines.find((l) => l.trim()) ?? '') || TYPES[x.b.type].name,
    })
    x.tw.forEach((t, j) => {
      const ty = y + 9 + ROW * (j + 0.5) + (h - 18 - x.tw.length * ROW) / 2
      const tx = d > 0 ? bx + BRANCH_W + GAP2 : bx - GAP2 - LEAF_W
      const a = d > 0 ? bx + BRANCH_W : bx
      const e = d > 0 ? tx : tx + LEAF_W
      const m = (a + e) / 2
      out.paths.push({ d: `M${a} ${by}C${m} ${by} ${m} ${ty + 12} ${e} ${ty + 12}`, width: 1.8 })
      out.leaves.push({ x: tx, y: ty - 13, w: LEAF_W, text: t, align: d > 0 ? 'left' : 'right' })
    })
    let ky = y + h
    for (const k of x.kids) {
      place(k, d, depth + 1, ky, { x: bx, by })
      ky += tall(k)
    }
  }
  for (const [list, d] of sides) {
    let y = cy - hs(list) / 2
    for (const x of list) {
      place(x, d, 0, y, null)
      y += tall(x)
    }
  }
  // Branches are listed in the order of the blocks on the note, whatever hangs under what.
  const order = new Map(idea.blocks.map((b, k) => [b.id, k]))
  out.branches.sort((p, q) => order.get(p.id)! - order.get(q.id)!)
  // What could not become parent and child is still shown: a dashed arrow between the inner edges of the two.
  const at = new Map(out.branches.map((b) => [b.id, b]))
  for (const l of loose) {
    const [a, b] = [at.get(l.a)!, at.get(l.b)!]
    const edge = (n: MapBranch) => (n.side > 0 ? n.x : n.x + n.w)
    const [ax, ay, bx, by] = [edge(a), a.y + 24, edge(b), b.y + 24]
    const bow = a.side === b.side ? Math.min(GAP2 - 4, 22 + Math.abs(by - ay) * 0.1) : cw / 2 + GAP1
    out.links.push({
      a: l.a,
      b: l.b,
      d: `M${ax} ${ay}C${ax - a.side * bow} ${ay} ${bx - b.side * bow} ${by} ${bx} ${by}`,
      head: `M${bx - b.side * 9} ${by - 6}L${bx} ${by}L${bx - b.side * 9} ${by + 6}`,
    })
  }
  return out
}
