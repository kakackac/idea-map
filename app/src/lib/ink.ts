import { PEN_COLORS } from '../model/templates'
import type { PenColor, Point, ShapeKind, Stroke } from '../model/types'

export const HEX = /^#[0-9a-f]{6}$/i

/** The CSS colour for a stroke's colour: a named pen, a six-digit hex, or plain ink for anything else. */
export function inkColor(c: string): string {
  return PEN_COLORS[c as PenColor] ?? (HEX.test(c) ? c : PEN_COLORS.ink)
}

/** How a stroke is painted: a highlighter is see-through, a pencil a little pale. */
export function strokeLook(s: Stroke): { color: string; opacity: number } {
  return { color: inkColor(s.c), opacity: s.t === 'hl' ? 0.38 : s.t === 'pencil' ? 0.72 : 1 }
}

/** A smooth path through the points (quadratic curves through midpoints). */
export function strokePath(pts: Point[]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`
  const last = pts[pts.length - 1]
  if (pts.length < 3) return d + ` L${last[0] + 0.1} ${last[1]}`
  for (let j = 1; j < pts.length - 1; j++) {
    d += ` Q${pts[j][0]} ${pts[j][1]} ${(pts[j][0] + pts[j + 1][0]) / 2} ${(pts[j][1] + pts[j + 1][1]) / 2}`
  }
  return d + ` L${last[0]} ${last[1]}`
}

/** What to draw for a stroke: one path, or one short path per segment when the pen reported pressure. */
export function strokeSegments(s: Stroke): { d: string; width: number }[] {
  const w = s.s || 2.6
  if (!s.p.length) return []
  if (s.sh && s.p.length > 1) return [{ d: s.p.map((q, j) => `${j ? 'L' : 'M'}${q[0]} ${q[1]}`).join(' '), width: w }]
  if (s.t === 'hl') return [{ d: strokePath(s.p), width: w }]
  if (s.p.length < 2 || !s.p.some((q) => q[2] != null)) return [{ d: strokePath(s.p), width: w }]
  return s.p.slice(1).map((q, j) => {
    const a = s.p[j]
    const pr = ((a[2] ?? 0.5) + (q[2] ?? 0.5)) / 2
    return { d: `M${a[0]} ${a[1]}L${q[0]} ${q[1]}`, width: w * (s.t === 'pencil' ? 0.5 + pr : 0.35 + 1.3 * pr) }
  })
}

/**
 * Rubs out whatever lies within r of p. Strokes that are cut are split into separate strokes.
 * Returns null when nothing was touched.
 */
export function eraseAt(strokes: Stroke[], p: [number, number], r: number): Stroke[] | null {
  const out: Stroke[] = []
  let changed = false
  const nearSegment = (a: Point, b: Point) => {
    const vx = b[0] - a[0]
    const vy = b[1] - a[1]
    const L = vx * vx + vy * vy
    let t = L ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L : 0
    t = Math.max(0, Math.min(1, t))
    return Math.hypot(a[0] + vx * t - p[0], a[1] + vy * t - p[1]) < r
  }
  for (const s of strokes) {
    let run: Point[] = []
    const flush = () => {
      if (run.length > 1 || (run.length === 1 && s.p.length === 1)) out.push({ ...s, p: run })
      run = []
    }
    s.p.forEach((q, j) => {
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < r) {
        changed = true
        flush()
        return
      }
      if (run.length && nearSegment(s.p[j - 1], q)) {
        changed = true
        flush()
      }
      run.push(q)
    })
    flush()
  }
  return changed ? out : null
}

const r1 = (v: number) => Math.round(v * 10) / 10

/** The points of a shape dragged from a to b. */
export function shapePoints(kind: ShapeKind, a: [number, number], b: [number, number]): [number, number][] {
  if (kind === 'rect') return [a, [b[0], a[1]], b, [a[0], b[1]], a]
  if (kind === 'oval') {
    const [cx, cy, rx, ry] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2]
    const n = 48
    const pts = Array.from({ length: n }, (_, k): [number, number] => [r1(cx + rx * Math.cos((k / n) * 2 * Math.PI)), r1(cy + ry * Math.sin((k / n) * 2 * Math.PI))])
    return [...pts, pts[0]]
  }
  if (kind === 'arrow') {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const head = Math.min(18, len * 0.4)
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
    const barb = (side: 1 | -1): [number, number] => [r1(b[0] - head * Math.cos(ang + side * 0.45)), r1(b[1] - head * Math.sin(ang + side * 0.45))]
    return [a, b, barb(-1), b, barb(1)]
  }
  return [a, b]
}

function near(s: Stroke, p: [number, number], r: number): boolean {
  if (s.p.length === 1) return Math.hypot(s.p[0][0] - p[0], s.p[0][1] - p[1]) < r
  for (let j = 1; j < s.p.length; j++) {
    const [a, b] = [s.p[j - 1], s.p[j]]
    const vx = b[0] - a[0]
    const vy = b[1] - a[1]
    const L = vx * vx + vy * vy
    const t = Math.max(0, Math.min(1, L ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L : 0))
    if (Math.hypot(a[0] + vx * t - p[0], a[1] + vy * t - p[1]) < r) return true
  }
  return false
}

/** Removes every stroke that passes within r of p, whole. Returns null when nothing was touched. */
export function eraseStrokes(strokes: Stroke[], p: [number, number], r: number): Stroke[] | null {
  const out = strokes.filter((s) => !near(s, p, r + (s.s || 2.6) / 2))
  return out.length === strokes.length ? null : out
}

/** The topmost stroke within r of p, or -1. */
export function strokeAt(strokes: Stroke[], p: [number, number], r: number): number {
  for (let k = strokes.length - 1; k >= 0; k--) if (near(strokes[k], p, r + (strokes[k].s || 2.6) / 2)) return k
  return -1
}

function inside(poly: [number, number][], q: Point): boolean {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]]
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}

/** Which strokes a lasso loop holds: those with most of their points inside it. */
export function lassoPick(strokes: Stroke[], loop: [number, number][]): number[] {
  if (loop.length < 3) return []
  return strokes.flatMap((s, k) => (s.p.filter((q) => inside(loop, q)).length >= s.p.length * 0.6 ? [k] : []))
}

export function moveStrokes(strokes: Stroke[], idx: number[], dx: number, dy: number): Stroke[] {
  const set = new Set(idx)
  return strokes.map((s, k) => (set.has(k) ? { ...s, p: s.p.map((q): Point => (q[2] == null ? [q[0] + dx, q[1] + dy] : [q[0] + dx, q[1] + dy, q[2]])) } : s))
}

/** The box round the picked strokes, pen width included; null when none are picked. */
export function bounds(strokes: Stroke[], idx: number[]): { x: number; y: number; w: number; h: number } | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const k of idx) {
    const s = strokes[k]
    if (!s) continue
    const h = (s.s || 2.6) / 2
    for (const q of s.p) {
      x0 = Math.min(x0, q[0] - h)
      y0 = Math.min(y0, q[1] - h)
      x1 = Math.max(x1, q[0] + h)
      y1 = Math.max(y1, q[1] + h)
    }
  }
  return x1 < x0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
