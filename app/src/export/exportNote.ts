export function fileName(title: string, ext: 'png' | 'pdf'): string {
  const base = title.replace(/[\\/:*?"<>|]/g, '').trim()
  return (base || '아이디어') + '.' + ext
}

export function pdfPageSize(w: number, h: number): { orientation: 'landscape' | 'portrait'; format: [number, number] } {
  return { orientation: w >= h ? 'landscape' : 'portrait', format: [w, h] }
}

const norm = (s: string) => s.replace(/["'\s]/g, '').toLowerCase()

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

/**
 * @font-face rules, with the font data inlined, for exactly the font pieces this page has loaded.
 * Korean web fonts come in a hundred-odd slices; the browser fetches only the slices the text uses, so those are the only ones the picture needs.
 */
async function usedFontCss(): Promise<string> {
  const loaded = new Set<string>()
  document.fonts.forEach((f) => {
    if (f.status === 'loaded') loaded.add([norm(f.family), f.weight, f.style, norm(f.unicodeRange)].join('|'))
  })
  const out: Promise<string>[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue // a stylesheet from another site cannot be read
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue
      const st = rule.style
      const get = (k: string) => st.getPropertyValue(k)
      const key = [norm(get('font-family')), get('font-weight') || '400', get('font-style') || 'normal', norm(get('unicode-range') || 'U+0-10FFFF')].join('|')
      if (!loaded.has(key)) continue
      const m = /url\(["']?([^"')]+)["']?\)/.exec(get('src'))
      if (!m) continue
      const url = new URL(m[1], sheet.href ?? location.href).href
      out.push(
        fetch(url)
          .then((r) => r.blob())
          .then(toDataUrl)
          .then((data) => `@font-face{font-family:${get('font-family')};font-style:${get('font-style') || 'normal'};font-weight:${get('font-weight') || '400'};src:url(${data});unicode-range:${get('unicode-range') || 'U+0-10FFFF'}}`),
      )
    }
  }
  return (await Promise.all(out)).join('\n')
}

/** Renders a NoteStatic node (it carries its size in data-w / data-h) to a PNG data URL at twice its size. */
async function renderNote(node: HTMLElement): Promise<{ url: string; w: number; h: number }> {
  const { toPng } = await import('html-to-image')
  const w = Number(node.dataset.w) || node.offsetWidth
  const h = Number(node.dataset.h) || node.offsetHeight
  const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#ffffff'
  await document.fonts.ready
  let fontEmbedCSS: string | undefined
  try {
    fontEmbedCSS = await usedFontCss()
  } catch (err) {
    console.error('font embedding failed, exporting with system fonts', err)
  }
  const url = await toPng(node, {
    pixelRatio: 2,
    width: w,
    height: h,
    backgroundColor,
    fontEmbedCSS,
    skipFonts: fontEmbedCSS === undefined,
    style: { transform: 'none', position: 'static' },
  })
  return { url, w, h }
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function exportPng(node: HTMLElement, title: string): Promise<void> {
  const { url } = await renderNote(node)
  download(await (await fetch(url)).blob(), fileName(title, 'png'))
}

export async function exportPdf(node: HTMLElement, title: string): Promise<void> {
  const { url, w, h } = await renderNote(node)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ ...pdfPageSize(w, h), unit: 'px', hotfixes: ['px_scaling'], compress: true })
  pdf.addImage(url, 'PNG', 0, 0, w, h)
  download(pdf.output('blob'), fileName(title, 'pdf'))
}
