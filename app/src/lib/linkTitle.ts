import { safeUrl } from './url'

const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']

export function isYouTube(u: string | undefined): boolean {
  const x = safeUrl(u)
  return !!x && HOSTS.includes(x.hostname)
}

/**
 * The title of a YouTube video, asked from YouTube's own public oEmbed address (no key, no account).
 * Only YouTube is asked, and only for YouTube addresses: a pasted address is never sent to anyone else.
 * Null when it is not a YouTube address or the title cannot be had; the link works the same without it.
 */
export async function fetchLinkTitle(u: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  if (!isYouTube(u)) return null
  const ctl = typeof AbortController === 'undefined' ? null : new AbortController()
  const timer = ctl && setTimeout(() => ctl.abort(), 8000)
  try {
    const r = await fetchImpl('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(u.trim()), { signal: ctl?.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!r.ok) return null
    const title: unknown = (await r.json())?.title
    return typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : null
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}
