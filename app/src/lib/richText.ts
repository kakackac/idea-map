const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (ch) => ENT[ch])
}

/** The only place user text becomes HTML: escape first, then turn the three markers into tags. */
export function richToHtml(line: string): string {
  return escapeHtml(line)
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
}

export function plain(line: string): string {
  return String(line).replace(/==|__|~~/g, '')
}

interface Style {
  u: boolean
  s: boolean
  h: boolean
}

/** Reads a contenteditable back into marker lines, whatever tags or inline styles the browser used. */
export function domToLines(root: HTMLElement): string[] {
  const lines = ['']
  const walk = (n: Node, st: Style) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec((n.nodeValue ?? '').replace(/ /g, ' '))!
      let c = m[2]
      if (c) {
        if (st.h) c = '==' + c + '=='
        if (st.u) c = '__' + c + '__'
        if (st.s) c = '~~' + c + '~~'
      }
      lines[lines.length - 1] += m[1] + c + m[3]
      return
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return
    const e = n as HTMLElement
    const tag = e.tagName
    if (tag === 'BR') {
      lines.push('')
      return
    }
    const block = /^(DIV|P|LI|UL|OL)$/.test(tag)
    if (block && lines[lines.length - 1] !== '') lines.push('')
    const td = e.style.textDecorationLine || e.style.textDecoration || ''
    const bg = e.style.backgroundColor
    const off = bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)'
    const next: Style = {
      u: st.u || tag === 'U' || td.includes('underline'),
      s: st.s || tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || td.includes('line-through'),
      h: off ? false : st.h || tag === 'MARK' || !!bg,
    }
    e.childNodes.forEach((c) => walk(c, next))
    if (block && lines[lines.length - 1] !== '') lines.push('')
  }
  walk(root, { u: false, s: false, h: false })
  return lines.map((x) => x.trim()).filter(Boolean)
}
