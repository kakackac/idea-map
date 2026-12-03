import { useEffect, useRef, useState } from 'react'
import { exportPdf, exportPng } from '../export/exportNote'
import type { Idea, Sector } from '../model/types'
import { NoteStatic } from './NoteStatic'

/** 내보내기: saves the whole note as one picture or a one-page PDF. */
export function ExportMenu({ idea, sector }: { idea: Idea; sector: Sector }) {
  const [open, setOpen] = useState(false)
  const [job, setJob] = useState<'png' | 'pdf' | null>(null)
  const [failed, setFailed] = useState(false)
  const node = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (box.current && e.target instanceof Node && !box.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  useEffect(() => {
    if (!job) return
    let alive = true
    // Two frames so the off-screen copy of the note has been laid out and measured before it is drawn.
    requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        try {
          if (!node.current) throw new Error('nothing to export')
          await (job === 'png' ? exportPng : exportPdf)(node.current, idea.t)
        } catch (err) {
          console.error(err)
          if (alive) setFailed(true)
        } finally {
          if (alive) setJob(null)
        }
      }),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job])

  const start = (k: 'png' | 'pdf') => {
    setFailed(false)
    setOpen(false)
    setJob(k)
  }

  return (
    <span className="menu" ref={box}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} disabled={!!job} onClick={() => setOpen(!open)}>
        {job ? '내보내는 중…' : '내보내기'}
      </button>
      {open && (
        <span className="pop" role="menu">
          <button type="button" role="menuitem" onClick={() => start('png')}>이미지(PNG)</button>
          <button type="button" role="menuitem" onClick={() => start('pdf')}>PDF</button>
        </span>
      )}
      {failed && <span role="alert" style={{ marginLeft: 6 }}>내보내기에 실패했어요. 다시 시도해 주세요.</span>}
      {job && (
        <div className="offscreen" aria-hidden="true">
          <NoteStatic idea={idea} sector={sector} ref={node} />
        </div>
      )}
    </span>
  )
}
