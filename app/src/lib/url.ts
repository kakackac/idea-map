/** Only http and https addresses may become links. */
export function safeUrl(u: string | undefined): URL | null {
  try {
    const x = new URL(String(u).trim())
    return x.protocol === 'https:' || x.protocol === 'http:' ? x : null
  } catch {
    return null
  }
}
