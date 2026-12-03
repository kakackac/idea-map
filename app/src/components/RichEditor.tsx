import { type CSSProperties, type Ref, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { domToLines, richToHtml } from '../lib/richText'

export interface RichHandle {
  lines(): string[]
}

const HILITE = 'rgba(255,214,0,.5)'
const isClear = (bg: string) => !bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)'

/** A memo editor: select text, then underline, strike or highlight it. Reads back as marker lines. */
export function RichEditor({ lines, style, ref, onLines }: { lines: string[]; style?: CSSProperties; ref?: Ref<RichHandle>; onLines?: (lines: string[]) => void }) {
  const el = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => ({ lines: () => (el.current ? domToLines(el.current) : lines) }))

  // The content is set once: after that the browser owns it while the person types.
  useLayoutEffect(() => {
    const r = el.current
    if (!r) return
    r.innerHTML = (lines.length ? lines : ['']).map((l) => `<div>${richToHtml(l) || '<br>'}</div>`).join('')
    r.focus()
    const sel = window.getSelection?.()
    if (sel && document.createRange) {
      const g = document.createRange()
      g.selectNodeContents(r)
      g.collapse(false)
      sel.removeAllRanges()
      sel.addRange(g)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = (cmd: 'u' | 's' | 'h') => {
    const r = el.current
    if (!r || !document.execCommand) return
    r.focus()
    try {
      document.execCommand('styleWithCSS', false, 'true')
    } catch {
      // older browsers: tags instead of styles, which domToLines also understands
    }
    if (cmd === 'u') document.execCommand('underline')
    else if (cmd === 's') document.execCommand('strikeThrough')
    else {
      let on = false
      for (let n: Node | null = window.getSelection()?.anchorNode ?? null; n && n !== r; n = n.parentNode) {
        if (n instanceof HTMLElement && (n.tagName === 'MARK' || !isClear(n.style.backgroundColor))) {
          on = true
          break
        }
      }
      document.execCommand('hiliteColor', false, on ? 'transparent' : HILITE)
    }
    onLines?.(domToLines(r))
  }
  // preventDefault on press keeps the text selection while the button is used.
  const btn = (cmd: 'u' | 's' | 'h') => ({ type: 'button' as const, onPointerDown: (e: { preventDefault(): void }) => e.preventDefault(), onClick: () => run(cmd) })

  return (
    <>
      <div className="row">
        <button {...btn('u')}><u>밑줄</u></button>
        <button {...btn('s')}><s>취소선</s></button>
        <button {...btn('h')}><mark>형광펜</mark></button>
      </div>
      <div className="rich" ref={el} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="내용" style={style} onInput={(e) => onLines?.(domToLines(e.currentTarget))} />
    </>
  )
}
