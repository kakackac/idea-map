import type { Block } from '../model/types'

export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
export const HANDLES: Handle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'sw', 'se']

/** First layout of a note: four columns, each block into the shortest one. */
export function masonry(blocks: Block[], heights: number[]): { x: number; y: number }[] {
  const cols = [92, 92, 92, 92]
  return blocks.map((_, k) => {
    let c = 0
    cols.forEach((h, j) => {
      if (h < cols[c] - 1) c = j
    })
    const at = { x: 24 + c * 306, y: cols[c] }
    cols[c] += (heights[k] || 80) + 34
    return at
  })
}

/** A place for a new block: the first clear spot in view, else under everything. */
export function findFreeSpot(
  blocks: Block[],
  view: { x: number; y: number; w: number; h: number },
  w: number,
): { x: number; y: number } {
  const free = (px: number, py: number) =>
    !blocks.some((b) => {
      const bx = b.x ?? 0
      const by = b.y ?? 0
      return px < bx + b.w + 16 && px + w + 16 > bx && py < by + (b.h || 80) + 16 && py + 190 > by
    })
  for (let py = Math.max(96, view.y + 20); py < view.y + view.h - 120; py += 36) {
    for (let px = view.x + 24; px < view.x + view.w - w - 10; px += 36) {
      if (free(px, py)) return { x: Math.round(px), y: Math.round(py) }
    }
  }
  return {
    x: Math.round(view.x + 24),
    y: Math.round(Math.max(96, ...blocks.map((b) => (b.y ?? 0) + (b.h || 80) + 30))),
  }
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/**
 * New size for a block being resized by one of its eight handles.
 * Corners scale width, text size and minimum height together; side edges change the width; top and bottom the minimum height.
 * anchorRight / anchorBottom say which side must stay put (the caller moves x / y once the new height is known).
 */
export function resize(
  start: { x: number; y: number; w: number; h: number; fs: number; mh: number },
  handle: Handle,
  dx: number,
  dy: number,
): { w: number; fs: number; mh: number; anchorRight: boolean; anchorBottom: boolean } {
  let { w, fs, mh } = start
  if (handle.length === 2) {
    const k = clamp((start.w + (handle[1] === 'e' ? dx : -dx)) / start.w, 0.4, 4)
    w = Math.round(start.w * k)
    fs = Math.round(start.fs * k * 100) / 100
    mh = Math.round(start.mh * k)
  } else if (handle === 'e' || handle === 'w') {
    w = Math.round(clamp(start.w + (handle === 'e' ? dx : -dx), 110, 1400))
  } else {
    mh = Math.max(0, Math.round(start.h + (handle === 's' ? dy : -dy)))
  }
  return { w, fs, mh, anchorRight: handle.includes('w'), anchorBottom: handle.includes('n') }
}
