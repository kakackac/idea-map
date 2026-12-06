export type Theme = 'system' | 'light' | 'dark'

const KEY = 'idea-map-theme'

/** The screen mode chosen on this device; following the system when nothing (or nonsense) is stored. */
export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

/** Marks the page so the stylesheet uses the light or dark colours; no mark means the system decides. */
export function applyTheme(t: Theme): void {
  const root = document.documentElement
  if (t === 'system') delete root.dataset.theme
  else root.dataset.theme = t
}

export function saveTheme(t: Theme): void {
  applyTheme(t)
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    // Storage can be closed (private windows, embedded previews): the choice then lasts until the page is closed.
  }
}
