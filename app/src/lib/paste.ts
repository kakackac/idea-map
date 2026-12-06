import { safeUrl } from './url'

const MAX = 20_000

export interface Pasted {
  type: 'text' | 'link'
  lines: string[]
  bullets?: false
}

/** What pasted text becomes on the note: a single web address is a link block, anything else a memo without bullets. */
export function fromClipboardText(raw: string): Pasted | null {
  const text = String(raw ?? '').slice(0, MAX).trim()
  if (!text) return null
  if (!/\s/.test(text) && safeUrl(text)) return { type: 'link', lines: [text] }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return lines.length ? { type: 'text', lines, bullets: false } : null
}
