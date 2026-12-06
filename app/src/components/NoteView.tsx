import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { findFreeSpot } from '../lib/layout'
import { layoutMap } from '../lib/mindmap'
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
export function NoteView({ idea, sector, startEditing }: { idea: Idea; sector: Sector; startEditing?: number | null }) {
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
  const step = (d: -1 | 1) => (mapOn ? setMapZoom : setZoom)((v) => clamp(Math.round((v + d * 0.1) * 10) / 10, 0.4, 2))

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
          <Canvas idea={idea} sector={sector} mode={mode} zoom={zoom} pen={pen} editing={editing} setEditing={setEditing} onInkChange={pushUndo} frame={frame} />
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
