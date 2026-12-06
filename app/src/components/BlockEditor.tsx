import { useEffect, useRef, useState } from 'react'
import { shrinkImage } from '../lib/image'
import { COLORS, FONTS, FONT_SIZES, TYPES } from '../model/templates'
import { listOf, remapChecks } from '../lib/list'
import type { Block, FontKey, ListStyle } from '../model/types'
import { nameLink } from '../store/linkName'
import { useStore } from '../store/store'
import { GridEditor, trimGrid } from './GridEditor'
import { RichEditor, type RichHandle } from './RichEditor'

const LISTS: [ListStyle, string, string][] = [
  ['none', '없음', '글머리표 없음'],
  ['dot', '• 점', '글머리표 점'],
  ['num', '1. 숫자', '글머리표 숫자'],
  ['dash', '– 줄표', '글머리표 줄표'],
  ['check', '☐ 체크', '체크리스트'],
]

/** The panel that replaces a block while it is being edited. Saves on 완료, Escape, or a press anywhere outside it. */
export function BlockEditor({ ideaId, block: b, zoom = 1, onClose }: { ideaId: number; block: Block; zoom?: number; onClose: () => void }) {
  const T = TYPES[b.type]
  const root = useRef<HTMLElement>(null)
  const rich = useRef<RichHandle>(null)
  // The memo text as last typed. Kept here because the text box itself is gone by the time an unmount is noticed.
  const typed = useRef<string[]>(b.lines ?? [])
  const file = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(b.title)
  const [text, setText] = useState((b.lines ?? []).join('\n'))
  const [grid, setGrid] = useState<string[][]>(() =>
    b.type === 'table' ? (b.cells?.length && b.cells[0]?.length ? b.cells : [['']]) : b.rows?.length ? b.rows : [['', '']],
  )
  const [fs, setFs] = useState(b.fs || 1)
  const [ff, setFf] = useState<FontKey>(b.ff ?? 'hand')
  const [c, setC] = useState(b.c)
  const [sum, setSum] = useState(!!b.sum)
  const [list, setList] = useState<ListStyle>(listOf(b))
  const [src, setSrc] = useState(b.src)
  const [photoError, setPhotoError] = useState(false)

  // What the panel currently holds, written to the store. Only what changed is written, so opening and closing a block does not count as arranging it by hand.
  const done = useRef(false)
  const write = () => {
    if (done.current) return
    // An emptied title stays empty: the block is then shown without one.
    const patch: Partial<Block> = { title: title.trim(), c, fs, ff }
    if (b.type === 'text') {
      const lines = rich.current?.lines() ?? typed.current
      Object.assign(patch, { lines, list })
      if (list === 'check') patch.checks = remapChecks(b.lines, b.checks, lines)
    }
    else if (b.type === 'table') Object.assign(patch, { cells: trimGrid(grid), sum })
    else if (b.type === 'chart') patch.rows = trimGrid(grid) as [string, string][]
    else patch.lines = text.split('\n').map((x) => x.trim()).filter(Boolean)
    if (b.type === 'image') patch.src = src
    // A title looked up for the old address does not describe a new one.
    const readdressed = b.type === 'link' && patch.lines?.[0] !== b.lines[0]
    if (readdressed) patch.name = undefined
    const was: Partial<Block> = { ...b, fs: b.fs || 1, ff: b.ff ?? 'hand', sum: !!b.sum, list: listOf(b) }
    const changed: Partial<Block> = Object.fromEntries(
      Object.entries(patch).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(was[k as keyof Block])),
    )
    if (readdressed && b.name) changed.name = undefined
    if (Object.keys(changed).length) useStore.getState().updateBlock(ideaId, b.id, changed)
    if (b.type === 'link' && (readdressed || !b.name)) void nameLink(ideaId, b.id)
  }
  const saveRef = useRef(() => {})
  saveRef.current = () => {
    write()
    done.current = true
    onClose()
  }
  const writeRef = useRef(write)
  writeRef.current = write

  useEffect(() => {
    done.current = false
    const outside = (e: PointerEvent) => {
      if (root.current && e.target instanceof Node && !root.current.contains(e.target)) saveRef.current()
    }
    // Leaving the page (closing the tab, switching apps on a phone) must not lose what is being typed.
    const flush = () => writeRef.current()
    const hidden = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hidden)
      // Closed some other way (keyboard, switching view): still keep what was typed.
      writeRef.current()
    }
  }, [])

  const step = (d: number) => {
    let si = 0
    FONT_SIZES.forEach((s, k) => {
      if (Math.abs(s - fs) < Math.abs(FONT_SIZES[si] - fs)) si = k
    })
    setFs(FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, si + d))])
  }
  const fontKeys = Object.keys(FONTS) as FontKey[]
  const noteFont = { fontSize: Math.round(18 * fs), fontFamily: FONTS[ff][1] }

  return (
    <section
      ref={root}
      className="blk ed"
      data-b={b.id}
      style={{
        left: b.x ?? 0,
        top: b.y ?? 0,
        width: Math.max(b.w, b.type === 'table' ? 380 : 320),
        ['--hl' as string]: `var(--${c})`,
        // On a zoomed-out sheet (phones start at 60%) the panel is scaled back up so its text and buttons stay usable.
        ...(zoom < 1 ? { transform: `scale(${Math.round((1 / zoom) * 1000) / 1000})`, transformOrigin: '0 0' } : {}),
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          saveRef.current()
        }
      }}
    >
      <input
        type="text"
        className="et"
        value={title}
        placeholder="제목 (비워 두면 제목 없이 보여요)"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          // Enter finishes, except the Enter that only completes a Korean syllable.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            saveRef.current()
          }
        }}
        aria-label="블록 제목"
      />
      <div className="row">
        <button type="button" onClick={() => step(-1)} aria-label="글씨 작게">가 −</button>
        <button type="button" onClick={() => step(1)} aria-label="글씨 크게">가 +</button>
        <button type="button" onClick={() => setFf(fontKeys[(fontKeys.indexOf(ff) + 1) % fontKeys.length])}>글꼴: {FONTS[ff][0]}</button>
      </div>
      {b.type === 'text' && (
        <div className="row" role="group" aria-label="글머리표">
          {LISTS.map(([k, mark, name]) => (
            <button key={k} type="button" aria-pressed={list === k} aria-label={name} onClick={() => setList(k)}>{mark}</button>
          ))}
        </div>
      )}

      {b.type === 'text' && <RichEditor ref={rich} lines={b.lines ?? []} style={noteFont} onLines={(l) => (typed.current = l)} />}

      {b.type === 'table' && (
        <>
          <GridEditor mode="table" value={grid} onChange={setGrid} />
          <div className="row">
            <button type="button" aria-pressed={sum} onClick={() => setSum(!sum)}>합계 줄</button>
          </div>
        </>
      )}

      {b.type === 'chart' && (
        <>
          <GridEditor mode="chart" value={grid} onChange={setGrid} />
        </>
      )}

      {(b.type === 'math' || b.type === 'link' || b.type === 'image') && (
        <>
          {b.type === 'image' && (
            <div className="row">
              <button type="button" onClick={() => file.current?.click()}>{src ? '사진 바꾸기' : '사진 고르기'}</button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  shrinkImage(f).then(
                    (url) => {
                      setSrc(url)
                      setPhotoError(false)
                    },
                    () => setPhotoError(true),
                  )
                }}
              />
            </div>
          )}
          {b.type === 'image' && src && <img src={src} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 160, marginBottom: 6, borderRadius: 6 }} />}
          {photoError && <p className="tip" role="alert">이 파일은 사진으로 열 수 없어요. 다른 사진을 골라 주세요.</p>}
          <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="내용" autoFocus style={b.type === 'image' ? { minHeight: 56 } : undefined} />
        </>
      )}

      <p className="tip">{(b.hint ? b.hint + ' · ' : '') + T.tip}</p>
      <div className="row">
        <button type="button" onClick={() => setC(COLORS[(COLORS.indexOf(c) + 1) % COLORS.length])}>색 바꾸기</button>
        <button
          type="button"
          onClick={() => {
            done.current = true
            useStore.getState().removeBlock(ideaId, b.id)
            onClose()
          }}
        >
          삭제
        </button>
        <button type="button" className="ok" onClick={() => saveRef.current()}>완료</button>
      </div>
    </section>
  )
}
