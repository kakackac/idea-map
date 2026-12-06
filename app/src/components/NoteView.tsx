import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { findFreeSpot } from '../lib/layout'
import { layoutMap } from '../lib/mindmap'
import { clampZoom, keepPoint, pinchZoom } from '../lib/zoom'
import type { BlockType, Idea, PenColor, Preset, Sector, Stroke } from '../model/types'
import { useStore } from '../store/store'
import { Canvas, type Editing } from './Canvas'
import { ExportMenu } from './ExportMenu'
import { MindMap } from './MindMap'
import { PresetDialog } from './PresetDialog'
import { type Mode, Toolbar } from './Toolbar'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const firstZoom = () => clamp(Math.round(((Math.min(window.innerWidth, 1400) - 28 || 1100) / 1230) * 10) / 10, 0.6, 1)

/** One open note: its toolbar, and either the canvas or the mind-map view. */
export function NoteView({ idea, sector, startEditing, found }: { idea: Idea; sector: Sector; startEditing?: number | null; found?: number | null }) {
  const store = useStore.getState
  const frame = useRef<HTMLElement>(null)
  const [mode, setMode] = useState<Mode>('edit')
  const [zoom, setZoom] = useState(firstZoom)
  const [mapOn, setMapOn] = useState(false)
  const [mapZoom, setMapZoom] = useState(1)
  const [editing, setEditing] = useState<Editing>(startEditing ?? null)
  const [pen, setPen] = useState<{ c: PenColor; s: number }>({ c: 'ink', s: 2.6 })
  const [undo, setUndo] = useState<Stroke[][]>([])
  const [pick, setPick] = useState<'table' | 'chart' | null>(null)
  const [reveal, setReveal] = useState(false)

  const pushUndo = (before: Stroke[]) => setUndo((u) => [...u.slice(-39), before])

  const add = (type: BlockType, preset?: Preset['x']) => {
    const f = frame.current
    const view = f
      ? { x: f.scrollLeft / zoom, y: f.scrollTop / zoom, w: f.clientWidth / zoom, h: f.clientHeight / zoom }
      : { x: 0, y: 0, w: 1000, h: 700 }
    const at = findFreeSpot(idea.blocks, view, type === 'table' ? 320 : 246)
    setMode('edit')
    setEditing(store().addBlock(idea.id, type, at, preset))
  }

  // Coming back from the map with a block picked: bring its editor into view.
  useLayoutEffect(() => {
    if (!reveal) return
    setReveal(false)
    frame.current?.querySelector('.ed')?.scrollIntoView?.({ block: 'center', inline: 'center' })
  }, [reveal])
  // Arriving from a search: bring the block that was found into view.
  useEffect(() => {
    if (found == null) return
    frame.current?.querySelector(`.blk[data-b="${found}"]`)?.scrollIntoView?.({ block: 'center', inline: 'center' })
  }, [found])
  const removed = useStore((x) => x.removed)
  const undoable = removed?.ideaId === idea.id ? removed : null
  // The offer to put a deleted block back goes away by itself.
  useEffect(() => {
    if (!removed) return
    const t = setTimeout(() => store().forgetRemoved(), 10_000)
    return () => clearTimeout(t)
  }, [removed, store])
  useEffect(() => {
    const f = frame.current
    // The map grows out from its middle, so that is where it opens; a note opens at its top-left.
    f?.scrollTo?.(mapOn ? Math.max(0, (f.scrollWidth - f.clientWidth) / 2) : 0, 0)
  }, [mapOn])

  const z = mapOn ? mapZoom : zoom

  // Two fingers (or Ctrl + wheel, which is also what a trackpad pinch sends) zoom around the spot they are on.
  const live = useRef({ z, set: setZoom })
  live.current = { z, set: mapOn ? setMapZoom : setZoom }
  const anchor = useRef<{ wx: number; wy: number; ox: number; oy: number } | null>(null)
  useLayoutEffect(() => {
    const f = frame.current
    const a = anchor.current
    if (!f || !a) return
    f.scrollLeft = keepPoint(a.wx, z, a.ox)
    f.scrollTop = keepPoint(a.wy, z, a.oy)
  }, [z])
  useEffect(() => {
    const f = frame.current
    if (!f) return
    let pinch: { d0: number; z0: number; wx: number; wy: number } | null = null
    const read = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]]
      const R = f.getBoundingClientRect()
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), ox: (a.clientX + b.clientX) / 2 - R.left, oy: (a.clientY + b.clientY) / 2 - R.top }
    }
    const zoomAt = (nz: number, wx: number, wy: number, ox: number, oy: number) => {
      anchor.current = { wx, wy, ox, oy }
      live.current.set(nz)
    }
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return (pinch = null)
      const g = read(e)
      const z0 = live.current.z
      pinch = { d0: g.d, z0, wx: (f.scrollLeft + g.ox) / z0, wy: (f.scrollTop + g.oy) / z0 }
    }
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const g = read(e)
      zoomAt(pinchZoom(pinch.z0, pinch.d0, g.d), pinch.wx, pinch.wy, g.ox, g.oy)
    }
    const end = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null
    }
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const R = f.getBoundingClientRect()
      const [ox, oy, z0] = [e.clientX - R.left, e.clientY - R.top, live.current.z]
      zoomAt(clampZoom(z0 * Math.exp(-e.deltaY * 0.0015)), (f.scrollLeft + ox) / z0, (f.scrollTop + oy) / z0, ox, oy)
    }
    f.addEventListener('touchstart', start, { passive: true })
    f.addEventListener('touchmove', move, { passive: false })
    f.addEventListener('touchend', end)
    f.addEventListener('touchcancel', end)
    f.addEventListener('wheel', wheel, { passive: false })
    return () => {
      f.removeEventListener('touchstart', start)
      f.removeEventListener('touchmove', move)
      f.removeEventListener('touchend', end)
      f.removeEventListener('touchcancel', end)
      f.removeEventListener('wheel', wheel)
    }
  }, [])
  const step = (d: -1 | 1) => {
    anchor.current = null
    ;(mapOn ? setMapZoom : setZoom)((v) => clamp(Math.round((v + d * 0.1) * 10) / 10, 0.4, 2))
  }

  return (
    <>
      <Toolbar
        mode={mode}
        mapOn={mapOn}
        zoom={z}
        pen={pen}
        canUndo={undo.length > 0}
        onAdd={(t) => (t === 'table' || t === 'chart' ? setPick(t) : add(t))}
        onMode={(m) => {
          setEditing(null)
          setMode(m)
        }}
        onPen={setPen}
        onClear={() => {
          if (!idea.strokes.length) return
          pushUndo(idea.strokes)
          store().setStrokes(idea.id, [])
        }}
        onUndo={() => {
          const last = undo.at(-1)
          if (!last) return
          setUndo(undo.slice(0, -1))
          store().setStrokes(idea.id, last)
        }}
        onMap={(on) => {
          anchor.current = null
          setEditing(null)
          if (on) {
            const fit = Math.floor(((frame.current?.clientWidth || 1000) / layoutMap(idea).w) * 10) / 10
            // Below 60% the handwriting is too small to read on a phone; the map scrolls sideways instead.
            setMapZoom(clamp(fit, 0.6, 1))
            setMode('edit')
          }
          setMapOn(on)
        }}
        onZoom={step}
        exportMenu={<ExportMenu idea={idea} sector={sector} />}
      />
      {undoable && (
        <p className="undo" role="status">
          블록을 지웠어요.
          <button type="button" onClick={() => store().restoreBlock()}>되돌리기</button>
        </p>
      )}
      <main className="sheet" ref={frame} data-mode={mode}>
        {mapOn ? (
          <MindMap
            idea={idea}
            color={sector.c}
            zoom={mapZoom}
            onPick={(id) => {
              setMapOn(false)
              setEditing(id)
              setReveal(true)
            }}
          />
        ) : (
          <Canvas idea={idea} sector={sector} mode={mode} zoom={zoom} pen={pen} editing={editing} setEditing={setEditing} onInkChange={pushUndo} frame={frame} found={found ?? null} />
        )}
      </main>
      {pick && (
        <PresetDialog
          kind={pick}
          onClose={() => setPick(null)}
          onPick={(p) => {
            const k = pick
            setPick(null)
            add(k, p)
          }}
        />
      )}
    </>
  )
}
