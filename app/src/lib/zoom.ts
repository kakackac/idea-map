export const ZOOM_MIN = 0.4
export const ZOOM_MAX = 2

export const clampZoom = (z: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(z * 100) / 100))

/** The zoom after two fingers that started `d0` apart are now `d1` apart. */
export function pinchZoom(z0: number, d0: number, d1: number): number {
  return d0 > 0 ? clampZoom((z0 * d1) / d0) : z0
}

/** How far the sheet must be scrolled so a point `at` into the note shows `offset` from the sheet's edge. */
export function keepPoint(at: number, zoom: number, offset: number): number {
  return Math.max(0, Math.round(at * zoom - offset))
}
