import type { Block, Idea } from '../model/types'

/** A box by its centre and half sizes. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

const heightOf = (b: Block) => b.h || 80

export function boxOf(b: Block): Box {
  const x = b.x ?? 0
  const y = b.y ?? 0
  return { x: x + b.w / 2, y: y + heightOf(b) / 2, w: b.w / 2 + 7, h: heightOf(b) / 2 + 7 }
}

/** Where the line from the centre of `from` towards `to` crosses the edge of `from`. */
export function edgePoint(from: Box, to: { x: number; y: number }): [number, number] {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const k = Math.min(dx ? from.w / Math.abs(dx) : 1e9, dy ? from.h / Math.abs(dy) : 1e9)
  return [from.x + dx * k, from.y + dy * k]
}

const f = (n: number) => n.toFixed(1)

/** A gently curved arrow path between the facing edges of two blocks. */
export function linkPath(a: Block, b: Block): string {
  const A = boxOf(a)
  const B = boxOf(b)
  const p = edgePoint(A, B)
  const q = edgePoint(B, A)
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  return `M${f(p[0])} ${f(p[1])} Q${f((p[0] + q[0]) / 2 - dy * 0.1)} ${f((p[1] + q[1]) / 2 + dx * 0.1)} ${f(q[0])} ${f(q[1])}`
}

/** A dashed arrow from a block's edge to a free point; null while the point is still inside the block. */
export function tempLinkPath(a: Block, pt: [number, number]): string | null {
  const A = boxOf(a)
  if (Math.abs(pt[0] - A.x) < A.w && Math.abs(pt[1] - A.y) < A.h) return null
  const p = edgePoint(A, { x: pt[0], y: pt[1] })
  return `M${f(p[0])} ${f(p[1])} L${pt[0]} ${pt[1]}`
}

/** The size of the sheet a note needs: everything on it plus a margin. */
export function extent(idea: Idea): { w: number; h: number } {
  let w = 700
  let h = 300
  for (const b of idea.blocks) {
    w = Math.max(w, (b.x ?? 0) + b.w)
    h = Math.max(h, (b.y ?? 0) + heightOf(b))
  }
  for (const s of idea.strokes ?? []) {
    for (const q of s.p) {
      w = Math.max(w, q[0])
      h = Math.max(h, q[1])
    }
  }
  return { w: w + 24, h: h + 24 }
}
