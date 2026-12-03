import type { Point, Stroke } from '../model/types'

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
  if (s.p.length < 2 || !s.p.some((q) => q[2] != null)) return [{ d: strokePath(s.p), width: w }]
  return s.p.slice(1).map((q, j) => {
    const a = s.p[j]
    const pr = ((a[2] ?? 0.5) + (q[2] ?? 0.5)) / 2
    return { d: `M${a[0]} ${a[1]}L${q[0]} ${q[1]}`, width: w * (0.35 + 1.3 * pr) }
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
