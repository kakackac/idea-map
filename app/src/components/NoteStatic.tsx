import { type Ref, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { extent } from '../lib/geometry'
import { masonry } from '../lib/layout'
import type { Idea, Sector } from '../model/types'
import { BlockView } from './BlockView'
import { InkLayer } from './InkLayer'
import { LinksLayer } from './LinksLayer'
import { NoteTitle } from './NoteTitle'

/** Measures the rendered blocks and gives positions to any that have none yet, without touching the store. */
function useLaidOut(idea: Idea, root: { current: HTMLElement | null }): Idea {
  const [heights, setHeights] = useState<number[]>([])
  useLayoutEffect(() => {
    const measure = () => {
      const els = root.current?.querySelectorAll<HTMLElement>(':scope > .blk') ?? []
      const next = Array.from(els, (el) => el.offsetHeight)
      setHeights((prev) => (prev.length === next.length && prev.every((h, k) => h === next[k]) ? prev : next))
    }
    measure()
    let alive = true
    document.fonts?.ready.then(() => alive && measure())
    return () => {
      alive = false
    }
  }, [idea.blocks, root])
  return useMemo(() => {
    const need = idea.blocks.some((b) => b.x == null || b.y == null)
    const at = need ? masonry(idea.blocks, heights) : null
    return { ...idea, blocks: idea.blocks.map((b, k) => ({ ...b, h: heights[k] || b.h, ...(at ? at[k] : {}) })) }
  }, [idea, heights])
}

/** A whole note drawn at its natural size, not interactive. Used for previews, the first screen and export. */
export function NoteStatic({ idea, sector, ref }: { idea: Idea; sector: Pick<Sector, 'name' | 'c'>; ref?: Ref<HTMLDivElement> }) {
  const own = useRef<HTMLDivElement | null>(null)
  const laid = useLaidOut(idea, own)
  const e = extent(laid)
  return (
    <div
      className="world note"
      data-bg={idea.bg}
      data-paper={idea.paper}
      data-w={e.w}
      data-h={e.h}
      style={{ width: e.w, height: e.h }}
      ref={(el) => {
        own.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
    >
      <LinksLayer idea={laid} />
      <NoteTitle title={idea.t} sector={sector} />
      {laid.blocks.map((b) => (
        <BlockView key={b.id} block={b} />
      ))}
      <InkLayer strokes={laid.strokes} />
    </div>
  )
}

/** A note shrunk to the width of its container, at most `maxHeight` tall. With `span`, only that much of the note's width is fitted and the rest is cut off, so the start stays readable. */
export function NoteMini({ idea, sector, maxHeight = 300, span }: { idea: Idea; sector: Pick<Sector, 'name' | 'c'>; maxHeight?: number; span?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const note = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const fit = () => {
      const m = box.current
      const w = note.current
      if (!m || !w) return
      const k = m.clientWidth / Math.min(span ?? Infinity, Number(w.dataset.w))
      w.style.transform = `scale(${k})`
      m.style.height = Math.min(Number(w.dataset.h) * k, maxHeight) + 'px'
    }
    fit()
    if (typeof ResizeObserver === 'undefined' || !box.current) return
    const ro = new ResizeObserver(fit)
    ro.observe(box.current)
    return () => ro.disconnect()
  })
  return (
    <div className="mini" ref={box} aria-hidden="true">
      <NoteStatic idea={idea} sector={sector} ref={note} />
    </div>
  )
}
