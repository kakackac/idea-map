import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { extent } from '../lib/geometry'
import { eraseAt, strokeSegments } from '../lib/ink'
import { type Handle, resize } from '../lib/layout'
import { PEN_COLORS } from '../model/templates'
import type { Block, Idea, PenColor, Point, Sector, Stroke } from '../model/types'
import { useStore } from '../store/store'
import { BlockEditor } from './BlockEditor'
import { BlockView } from './BlockView'
import { InkLayer } from './InkLayer'
import { LinksLayer } from './LinksLayer'
import { NoteTitle } from './NoteTitle'
import type { Mode } from './Toolbar'

export type Editing = number | 't' | null

type Act =
  | { k: 'drag'; id: number; sx: number; sy: number; bx: number; by: number; moved: boolean; onLink: boolean; patch: Partial<Block> | null }
  | { k: 'rz'; id: number; h: Handle; sx: number; sy: number; start: { x: number; y: number; w: number; h: number; fs: number; mh: number }; patch: Partial<Block> | null }
  | { k: 'pen'; s: Stroke }
  | { k: 'erase'; strokes: Stroke[]; changed: boolean }
  | { k: 'link'; fresh: boolean; sx: number; sy: number }
  | { k: 'ttl' }

interface Props {
  idea: Idea
  sector: Sector
  mode: Mode
  zoom: number
  pen: { c: PenColor; s: number }
  editing: Editing
  setEditing(v: Editing): void
  /** Called with the strokes as they were, just before ink is added or rubbed out. */
  onInkChange(before: Stroke[]): void
  frame: RefObject<HTMLElement | null>
}

const SVG = 'http://www.w3.org/2000/svg'

/** The free-placement sheet: move, resize, connect and draw. One Pointer Events path for finger, pen and mouse. */
export function Canvas({ idea, sector, mode, zoom: z, pen, editing, setEditing, onInkChange, frame }: Props) {
  const store = useStore.getState
  const world = useRef<HTMLDivElement>(null)
  const liveG = useRef<SVGGElement>(null)
  const act = useRef<Act | null>(null)
  /** The pointer that owns the gesture in progress; every other pointer (a resting palm, a second finger) is ignored until it ends. */
  const owner = useRef<number | null>(null)
  const penSeen = useRef(false)
  const [live, setLive] = useState<{ id: number; patch: Partial<Block> } | null>(null)
  const [linkFrom, setLinkFrom] = useState<number | null>(null)
  const [linkPt, setLinkPt] = useState<[number, number] | null>(null)
  const [inkLocal, setInkLocal] = useState<Stroke[] | null>(null)
  const [view, setView] = useState({ w: 0, h: 0 })
  const [titleDraft, setTitleDraft] = useState(idea.t)

  const shown: Idea = {
    ...idea,
    blocks: live ? idea.blocks.map((b) => (b.id === live.id ? { ...b, ...live.patch } : b)) : idea.blocks,
    strokes: inkLocal ?? idea.strokes,
  }

  // Leaving link mode drops a half-made connection.
  useEffect(() => {
    if (mode !== 'link') {
      setLinkFrom(null)
      setLinkPt(null)
    }
  }, [mode])

  useEffect(() => {
    const f = frame.current
    if (!f) return
    const read = () => setView((v) => (v.w === f.clientWidth && v.h === f.clientHeight ? v : { w: f.clientWidth, h: f.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(f)
    return () => ro.disconnect()
  }, [frame])

  // Keep each block's measured height in the store (arrows and placement need it), and lay out a note that has never been placed.
  const measure = (force?: boolean) => {
    const w = world.current
    if (!w || act.current) return
    const heights = idea.blocks.map((b) => {
      const el = w.querySelector<HTMLElement>(`:scope > .blk[data-b="${b.id}"]:not(.ed)`)
      return el ? el.offsetHeight : 0
    })
    store().placeBlocks(idea.id, heights, force)
  }
  const measureRef = useRef(measure)
  measureRef.current = measure
  useLayoutEffect(() => {
    measureRef.current()
  })
  useEffect(() => {
    let alive = true
    // Handwriting fonts arrive after first paint and change every height; tidy once they are in, unless the person has arranged the note.
    document.fonts?.ready.then(() => alive && measureRef.current(useStore.getState().ideas.find((i) => i.id === idea.id)?.auto !== false))
    return () => {
      alive = false
    }
  }, [idea.id])

  const wpos = (e: { clientX: number; clientY: number }): [number, number] => {
    const R = world.current!.getBoundingClientRect()
    return [Math.round((e.clientX - R.left) / z), Math.round((e.clientY - R.top) / z)]
  }
  const ppos = (e: PointerEvent): Point => {
    const q = wpos(e)
    return e.pointerType === 'pen' && e.pressure > 0 ? [q[0], q[1], Math.round(e.pressure * 100) / 100] : q
  }
  const drawLive = (s: Stroke | null) => {
    const g = liveG.current
    if (!g) return
    g.replaceChildren(
      ...(s ? strokeSegments(s) : []).map((seg) => {
        const p = document.createElementNS(SVG, 'path')
        p.setAttribute('d', seg.d)
        p.setAttribute('stroke-width', seg.width.toFixed(2))
        return p
      }),
    )
    g.style.stroke = s ? PEN_COLORS[s.c] : ''
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (act.current) return
    begin(e)
    if (act.current) owner.current = e.pointerId
  }
  const begin = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return
    const t = e.target as Element
    if (t.closest('.ed,.ttlin')) return
    if (mode === 'pen' || mode === 'erase') {
      if (e.pointerType === 'pen') penSeen.current = true
      else if (e.pointerType === 'touch' && penSeen.current) return // a resting palm, once a pen is in use
      e.preventDefault()
      if (mode === 'erase') {
        act.current = { k: 'erase', strokes: idea.strokes, changed: false }
        erase(e.nativeEvent)
        return
      }
      const s: Stroke = { p: [ppos(e.nativeEvent)], c: pen.c, s: pen.s }
      act.current = { k: 'pen', s }
      drawLive(s)
      return
    }
    const bl = t.closest<HTMLElement>('.blk')
    const id = bl ? Number(bl.dataset.b) : null
    if (mode === 'link') {
      if (linkFrom !== null) {
        act.current = { k: 'link', fresh: false, sx: e.clientX, sy: e.clientY }
        setLinkPt(wpos(e))
      } else if (id !== null) {
        e.preventDefault()
        setLinkFrom(id)
        setLinkPt(wpos(e))
        act.current = { k: 'link', fresh: true, sx: e.clientX, sy: e.clientY }
      }
      return
    }
    if (id !== null) {
      const b = idea.blocks.find((x) => x.id === id)
      if (!b) return
      const hd = t.closest<HTMLElement>('.rz')
      if (hd) {
        e.preventDefault()
        act.current = {
          k: 'rz', id, h: hd.dataset.h as Handle, sx: e.clientX, sy: e.clientY, patch: null,
          start: { x: b.x ?? 0, y: b.y ?? 0, w: b.w, h: bl!.offsetHeight || b.h || 80, fs: b.fs || 1, mh: b.mh || 0 },
        }
        return
      }
      const onLink = !!t.closest('a')
      act.current = { k: 'drag', id, sx: e.clientX, sy: e.clientY, bx: b.x ?? 0, by: b.y ?? 0, moved: false, onLink, patch: null }
      if (!onLink) e.preventDefault()
    } else if (t.closest('.ttl')) act.current = { k: 'ttl' }
  }

  const erase = (e: PointerEvent) => {
    const a = act.current
    if (a?.k !== 'erase') return
    const out = eraseAt(a.strokes, wpos(e), 11 / z)
    if (!out) return
    if (!a.changed) onInkChange(idea.strokes)
    a.changed = true
    a.strokes = out
    setInkLocal(out)
  }

  const onMove = (e: PointerEvent) => {
    const a = act.current
    if (!a) {
      if (mode === 'link' && linkFrom !== null) setLinkPt(wpos(e))
      return
    }
    if (e.pointerId !== owner.current) return
    if (a.k === 'erase') return erase(e)
    if (a.k === 'pen') {
      const evs = e.getCoalescedEvents?.() ?? []
      for (const v of evs.length ? evs : [e]) {
        const q = ppos(v)
        const l = a.s.p[a.s.p.length - 1]
        if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 2) a.s.p.push(q)
      }
      drawLive(a.s)
      return
    }
    if (a.k === 'link') return setLinkPt(wpos(e))
    if (a.k === 'ttl') return
    const dx = (e.clientX - a.sx) / z
    const dy = (e.clientY - a.sy) / z
    if (a.k === 'drag') {
      if (!a.moved && Math.hypot(dx, dy) * z < 5) return
      a.moved = true
      a.patch = { x: Math.max(0, Math.round(a.bx + dx)), y: Math.max(0, Math.round(a.by + dy)) }
      setLive({ id: a.id, patch: a.patch })
      return
    }
    const el = world.current?.querySelector<HTMLElement>(`:scope > .blk[data-b="${a.id}"]`)
    if (!el) return
    const r = resize(a.start, a.h, dx, dy)
    // Apply the size now so the browser can say how tall the block became; React then renders the same values.
    el.style.width = r.w + 'px'
    el.style.fontSize = Math.round(18 * r.fs) + 'px'
    el.style.minHeight = r.mh + 'px'
    const h = el.offsetHeight
    a.patch = {
      w: r.w,
      fs: r.fs,
      mh: Math.min(r.mh, h),
      h,
      x: r.anchorRight ? Math.max(0, a.start.x + a.start.w - r.w) : a.start.x,
      y: r.anchorBottom ? Math.max(0, a.start.y + a.start.h - h) : a.start.y,
    }
    setLive({ id: a.id, patch: a.patch })
  }

  const onUp = (e: PointerEvent) => {
    const a = act.current
    if (!a || e.pointerId !== owner.current) return
    act.current = null
    if (a.k === 'pen') {
      onInkChange(idea.strokes)
      store().setStrokes(idea.id, [...idea.strokes, a.s])
      drawLive(null)
    } else if (a.k === 'erase') {
      if (a.changed) store().setStrokes(idea.id, a.strokes)
      setInkLocal(null)
    } else if (a.k === 'ttl') {
      setTitleDraft(idea.t)
      setEditing('t')
    } else if (a.k === 'rz') {
      if (a.patch) store().updateBlock(idea.id, a.id, a.patch)
      setLive(null)
    } else if (a.k === 'drag') {
      if (a.moved && a.patch) store().updateBlock(idea.id, a.id, a.patch)
      else if (!a.moved && !a.onLink) setEditing(a.id)
      setLive(null)
    } else if (a.k === 'link') {
      const t = document.elementFromPoint(e.clientX, e.clientY)
      const bl = t?.closest<HTMLElement>('.blk')
      const id = bl && world.current?.contains(bl) ? Number(bl.dataset.b) : null
      if (linkFrom !== null && id !== null && id !== linkFrom) {
        store().toggleLink(idea.id, linkFrom, id)
        setLinkFrom(null)
        setLinkPt(null)
      } else if (!(id === linkFrom && a.fresh && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) < 8)) {
        // Released on empty paper: give up. A press without movement on the source keeps the arrow following the pointer.
        setLinkFrom(null)
        setLinkPt(null)
      }
    }
  }

  const onCancel = (e: PointerEvent) => {
    const a = act.current
    if (!a || e.pointerId !== owner.current) return
    act.current = null
    drawLive(null)
    setLive(null)
    setInkLocal(null)
    if (a.k === 'link') {
      setLinkFrom(null)
      setLinkPt(null)
    }
  }

  // Window-level listeners instead of pointer capture, so a plain click on a link inside a block still works.
  const handlers = useRef({ onMove, onUp, onCancel })
  handlers.current = { onMove, onUp, onCancel }
  useEffect(() => {
    const move = (e: PointerEvent) => handlers.current.onMove(e)
    const up = (e: PointerEvent) => handlers.current.onUp(e)
    const cancel = (e: PointerEvent) => handlers.current.onCancel(e)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [])

  const saveTitle = () => {
    const v = titleDraft.trim()
    if (v && v !== idea.t) store().renameIdea(idea.id, v)
    setEditing(null)
  }

  const e = extent(shown)
  const W = Math.max(e.w + 500, Math.ceil(view.w / z))
  const H = Math.max(e.h + 400, Math.ceil(view.h / z))

  return (
    <div className="sizer" style={{ width: W * z, height: H * z }}>
      <div className="world" ref={world} style={{ width: W, height: H, transform: `scale(${z})` }} onPointerDown={onDown}>
        <LinksLayer idea={shown} temp={linkFrom !== null && linkPt ? { from: linkFrom, pt: linkPt } : null} />
        {editing === 't' ? (
          <input
            className="ttlin"
            aria-label="제목"
            autoFocus
            value={titleDraft}
            onChange={(ev) => setTitleDraft(ev.target.value)}
            onFocus={(ev) => ev.target.select()}
            onBlur={saveTitle}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === 'Escape') {
                ev.preventDefault()
                saveTitle()
              }
            }}
          />
        ) : (
          <NoteTitle title={idea.t} sector={sector} />
        )}
        {shown.blocks.map((b) =>
          editing === b.id ? (
            <BlockEditor key={b.id} ideaId={idea.id} block={b} zoom={z} onClose={() => setEditing(null)} />
          ) : (
            <BlockView key={b.id} block={b} handles className={(live?.id === b.id ? 'drag' : '') + (linkFrom === b.id ? ' src' : '')} />
          ),
        )}
        <InkLayer strokes={shown.strokes} liveRef={liveG} />
      </div>
    </div>
  )
}
