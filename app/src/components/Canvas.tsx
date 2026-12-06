import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { extent } from '../lib/geometry'
import { shrinkImage } from '../lib/image'
import { bounds, eraseAt, eraseStrokes, lassoPick, moveStrokes, shapePoints, strokeAt, strokeLook, strokeSegments } from '../lib/ink'
import { type Handle, findFreeSpot, resize } from '../lib/layout'
import { fromClipboardText } from '../lib/paste'
import type { Block, Idea, Point, Sector, ShapeKind, Stroke } from '../model/types'
import { nameLink } from '../store/linkName'
import { useStore } from '../store/store'
import { BlockEditor } from './BlockEditor'
import { BlockView } from './BlockView'
import { InkLayer } from './InkLayer'
import { LinksLayer } from './LinksLayer'
import { NoteTitle } from './NoteTitle'
import { type Eraser, type Mode, isDraw, isShape } from './Toolbar'

export type Editing = number | 't' | null

type Act =
  | { k: 'drag'; id: number; sx: number; sy: number; bx: number; by: number; moved: boolean; onLink: boolean; ck: number | null; patch: Partial<Block> | null }
  | { k: 'rz'; id: number; h: Handle; sx: number; sy: number; start: { x: number; y: number; w: number; h: number; fs: number; mh: number }; patch: Partial<Block> | null }
  | { k: 'pen'; s: Stroke }
  | { k: 'erase'; strokes: Stroke[]; changed: boolean }
  | { k: 'shape'; kind: ShapeKind; a: [number, number]; s: Stroke; moved: boolean }
  | { k: 'lasso'; p: [number, number][] }
  | { k: 'move'; sx: number; sy: number; strokes: Stroke[] | null }
  | { k: 'link'; fresh: boolean; sx: number; sy: number }
  | { k: 'ttl' }

interface Props {
  idea: Idea
  sector: Sector
  mode: Mode
  zoom: number
  pen: { c: string; s: number }
  /** Whether the eraser rubs out what it touches or takes whole strokes. */
  eraser?: Eraser
  /** The strokes the lasso holds, by position. */
  picked?: number[]
  onPick?(idx: number[]): void
  editing: Editing
  setEditing(v: Editing): void
  /** Called with the strokes as they were, just before ink is added or rubbed out. */
  onInkChange(before: Stroke[]): void
  frame: RefObject<HTMLElement | null>
  /** A block to point out, when a search led here. */
  found?: number | null
}

const SVG = 'http://www.w3.org/2000/svg'
const NONE: number[] = []

/** The free-placement sheet: move, resize, connect and draw. One Pointer Events path for finger, pen and mouse. */
export function Canvas({ idea, sector, mode, zoom: z, pen, editing, setEditing, onInkChange, frame, found, eraser = 'part', picked = NONE, onPick }: Props) {
  const store = useStore.getState
  const world = useRef<HTMLDivElement>(null)
  const liveG = useRef<SVGGElement>(null)
  const act = useRef<Act | null>(null)
  /** The pointer that owns the gesture in progress; every other pointer (a resting palm, a second finger) is ignored until it ends. */
  const owner = useRef<number | null>(null)
  const penSeen = useRef(false)
  /** Where on the paper the pointer was last seen: typed and pasted things land there. */
  const lastPt = useRef<[number, number] | null>(null)
  const lastTap = useRef({ t: 0, x: 0, y: 0 })
  const madeAt = useRef(0)
  const [live, setLive] = useState<{ id: number; patch: Partial<Block> } | null>(null)
  const [linkFrom, setLinkFrom] = useState<number | null>(null)
  const [linkPt, setLinkPt] = useState<[number, number] | null>(null)
  const [inkLocal, setInkLocal] = useState<Stroke[] | null>(null)
  const [loop, setLoop] = useState<[number, number][] | null>(null)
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
    const look = s && strokeLook(s)
    g.style.stroke = look ? look.color : ''
    g.style.opacity = look ? String(look.opacity) : ''
  }

  const isPaper = (t: EventTarget | null) => t instanceof Element && !t.closest('.blk,.ttl,.ttlin,.ed,a,button,input,textarea')
  /** Where something new goes: under the pointer when it is in sight, otherwise the first free place in view. */
  const spot = (w = 246) => {
    const f = frame.current
    const view = f ? { x: f.scrollLeft / z, y: f.scrollTop / z, w: f.clientWidth / z, h: f.clientHeight / z } : { x: 0, y: 0, w: 1000, h: 700 }
    const p = lastPt.current
    if (p && f && p[0] >= view.x && p[0] <= view.x + view.w && p[1] >= view.y && p[1] <= view.y + view.h) {
      // The next thing goes a little further on, not exactly on top.
      lastPt.current = [p[0] + 28, p[1] + 28]
      return { x: Math.max(0, p[0]), y: Math.max(0, p[1]) }
    }
    return findFreeSpot(idea.blocks, view, w)
  }
  /** A memo to type into straight away, with no dots in front of its lines. */
  const startMemo = (at: { x: number; y: number }) => {
    madeAt.current = Date.now()
    const id = store().addBlock(idea.id, 'text', at, { bullets: false, title: '' })
    // Shown at once, so a key already on its way down lands in the new memo.
    flushSync(() => setEditing(id))
  }
  const onDouble = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (mode !== 'edit' || editing !== null || !isPaper(e.target) || Date.now() - madeAt.current < 600) return
    const [x, y] = wpos(e)
    startMemo({ x, y })
  }

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    lastPt.current = wpos(e)
    if (e.pointerType === 'touch' && mode === 'edit' && editing === null && isPaper(e.target)) {
      // Two quick taps on empty paper: not every phone browser reports that as a double-click.
      const now = Date.now()
      const l = lastTap.current
      if (now - l.t < 350 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 30) {
        lastTap.current.t = 0
        const [x, y] = lastPt.current
        return startMemo({ x, y })
      }
      lastTap.current = { t: now, x: e.clientX, y: e.clientY }
    }
    if (act.current) return
    begin(e)
    if (act.current) owner.current = e.pointerId
  }
  const begin = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return
    const t = e.target as Element
    if (t.closest('.ed,.ttlin')) return
    if (isDraw(mode)) {
      if (e.pointerType === 'pen') penSeen.current = true
      else if (e.pointerType === 'touch' && penSeen.current) return // a resting palm, once a pen is in use
      e.preventDefault()
      if (mode === 'erase') {
        act.current = { k: 'erase', strokes: idea.strokes, changed: false }
        erase(e.nativeEvent)
        return
      }
      if (mode === 'lasso') {
        const q = wpos(e)
        const box = bounds(idea.strokes, picked)
        const pad = 8 / z
        // A press inside the box round the picked strokes moves them; anywhere else starts a new loop.
        if (box && q[0] >= box.x - pad && q[0] <= box.x + box.w + pad && q[1] >= box.y - pad && q[1] <= box.y + box.h + pad) act.current = { k: 'move', sx: q[0], sy: q[1], strokes: null }
        else {
          act.current = { k: 'lasso', p: [q] }
          setLoop([q])
        }
        return
      }
      if (isShape(mode)) {
        const a = wpos(e)
        act.current = { k: 'shape', kind: mode, a, s: { p: [a], c: pen.c, s: pen.s, sh: true }, moved: false }
        return
      }
      const s: Stroke = { p: [ppos(e.nativeEvent)], c: pen.c, s: pen.s }
      if (mode !== 'pen') s.t = mode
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
      const box = t.closest<HTMLElement>('[data-ck]')
      act.current = { k: 'drag', id, sx: e.clientX, sy: e.clientY, bx: b.x ?? 0, by: b.y ?? 0, moved: false, onLink, ck: box ? Number(box.dataset.ck) : null, patch: null }
      if (!onLink) e.preventDefault()
    } else if (t.closest('.ttl')) act.current = { k: 'ttl' }
  }

  const erase = (e: PointerEvent) => {
    const a = act.current
    if (a?.k !== 'erase') return
    const out = (eraser === 'stroke' ? eraseStrokes : eraseAt)(a.strokes, wpos(e), 11 / z)
    if (!out) return
    if (!a.changed) onInkChange(idea.strokes)
    a.changed = true
    a.strokes = out
    setInkLocal(out)
  }

  const onMove = (e: PointerEvent) => {
    const a = act.current
    if (!a) {
      if (world.current && e.target instanceof Node && world.current.contains(e.target)) lastPt.current = wpos(e)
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
    if (a.k === 'shape') {
      const q = wpos(e)
      if (Math.hypot(q[0] - a.a[0], q[1] - a.a[1]) * z >= 4) a.moved = true
      a.s.p = shapePoints(a.kind, a.a, q)
      drawLive(a.moved ? a.s : null)
      return
    }
    if (a.k === 'lasso') {
      const q = wpos(e)
      const l = a.p[a.p.length - 1]
      if (Math.hypot(q[0] - l[0], q[1] - l[1]) * z >= 3) {
        a.p.push(q)
        setLoop([...a.p])
      }
      return
    }
    if (a.k === 'move') {
      const q = wpos(e)
      a.strokes = moveStrokes(idea.strokes, picked, q[0] - a.sx, q[1] - a.sy)
      setInkLocal(a.strokes)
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
    } else if (a.k === 'shape') {
      if (a.moved) {
        onInkChange(idea.strokes)
        store().setStrokes(idea.id, [...idea.strokes, a.s])
      }
      drawLive(null)
    } else if (a.k === 'lasso') {
      setLoop(null)
      if (a.p.length >= 4) onPick?.(lassoPick(idea.strokes, a.p))
      else {
        const k = strokeAt(idea.strokes, a.p[0], 8 / z)
        onPick?.(k < 0 ? [] : [k])
      }
    } else if (a.k === 'move') {
      if (a.strokes) {
        onInkChange(idea.strokes)
        store().setStrokes(idea.id, a.strokes)
      }
      setInkLocal(null)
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
      else if (!a.moved && a.ck !== null) store().toggleCheck(idea.id, a.id, a.ck)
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
    setLoop(null)
    if (a.k === 'link') {
      setLinkFrom(null)
      setLinkPt(null)
    }
  }

  /** True when keys and pastes belong to the paper: nothing is being edited, no field has the focus, no dialog is open. */
  const paperHasKeys = () => {
    if (mode !== 'edit' || editing !== null || document.querySelector('[role=dialog]')) return false
    const a = document.activeElement
    return !a || a === document.body || a instanceof HTMLButtonElement || a === frame.current
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !paperHasKeys()) return
    // A letter, digit or sign, or the first key of a Korean syllable (reported as "Process"). Space and Enter keep their usual jobs.
    if (!((e.key.length === 1 && e.key !== ' ') || e.key === 'Process')) return
    startMemo(spot())
  }
  const onPaste = (e: ClipboardEvent) => {
    const cd = e.clipboardData
    if (!cd || e.defaultPrevented || !paperHasKeys()) return
    const photo = Array.from(cd.files ?? []).find((f) => f.type.startsWith('image/'))
    if (photo) {
      e.preventDefault()
      const at = spot()
      const id = idea.id
      // A file that turns out not to be a picture is dropped: there is nothing to show for it.
      shrinkImage(photo).then((src) => useStore.getState().ideas.some((i) => i.id === id) && store().addBlock(id, 'image', at, { src, title: '' }), () => {})
      return
    }
    const got = fromClipboardText(cd.getData('text/plain'))
    if (!got) return
    e.preventDefault()
    const blockId = store().addBlock(idea.id, got.type, spot(), got.type === 'text' ? { lines: got.lines, bullets: false, title: '' } : { lines: got.lines })
    if (got.type === 'link') void nameLink(idea.id, blockId)
  }
  /** A second finger means a pinch: whatever the first finger had started is dropped. */
  const onTouches = (e: TouchEvent) => {
    if (e.touches.length < 2 || !act.current) return
    const a = act.current
    act.current = null
    drawLive(null)
    setLive(null)
    setInkLocal(null)
    setLoop(null)
    if (a.k === 'link') {
      setLinkFrom(null)
      setLinkPt(null)
    }
  }

  // Window-level listeners instead of pointer capture, so a plain click on a link inside a block still works.
  const handlers = useRef({ onMove, onUp, onCancel, onKey, onPaste, onTouches })
  handlers.current = { onMove, onUp, onCancel, onKey, onPaste, onTouches }
  useEffect(() => {
    const move = (e: PointerEvent) => handlers.current.onMove(e)
    const up = (e: PointerEvent) => handlers.current.onUp(e)
    const cancel = (e: PointerEvent) => handlers.current.onCancel(e)
    const key = (e: KeyboardEvent) => handlers.current.onKey(e)
    const paste = (e: ClipboardEvent) => handlers.current.onPaste(e)
    const touches = (e: TouchEvent) => handlers.current.onTouches(e)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchstart', touches, { passive: true })
    document.addEventListener('keydown', key)
    document.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchstart', touches)
      document.removeEventListener('keydown', key)
      document.removeEventListener('paste', paste)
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
      <div className="world" ref={world} style={{ width: W, height: H, transform: `scale(${z})` }} onPointerDown={onDown} onDoubleClick={onDouble}>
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
            <BlockView key={b.id} block={b} handles onCheck={(line) => store().toggleCheck(idea.id, b.id, line)} className={(live?.id === b.id ? 'drag' : '') + (linkFrom === b.id ? ' src' : '') + (found === b.id ? ' found' : '')} />
          ),
        )}
        <InkLayer strokes={shown.strokes} liveRef={liveG} box={mode === 'lasso' ? bounds(shown.strokes, picked) : null} loop={loop} zoom={z} />
      </div>
    </div>
  )
}
