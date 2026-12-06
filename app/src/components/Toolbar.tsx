import type { ReactNode } from 'react'
import { HEX, inkColor } from '../lib/ink'
import { HL_WIDTHS, PALETTE, PEN_WIDTHS, TYPES } from '../model/templates'
import type { BlockType, ShapeKind } from '../model/types'
import { Icon } from './Icon'

/** What a press on the paper does: pick and move blocks, connect them, or one of the drawing tools. */
export type Mode = 'edit' | 'link' | 'pen' | 'pencil' | 'hl' | 'erase' | 'lasso' | ShapeKind
export type Eraser = 'part' | 'stroke'

export const isDraw = (m: Mode) => m !== 'edit' && m !== 'link'
export const isShape = (m: Mode): m is ShapeKind => m === 'line' || m === 'arrow' || m === 'rect' || m === 'oval'

const EDIT: [Mode, string, string] = ['edit', '선택', 'M6 4l12 8-5 1 3 6-2 1-3-6-4 3z']
const LINK: [Mode, string, string] = ['link', '연결', 'M4 12h13M13 7l5 5-5 5M2.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0']
const DRAW_ICON = 'M4 20c3-1 4-4 6-4s2 3 4 3 3-5 6-6M14 4l4 4-7 7-4 1 1-4z'
const PENS: [Mode, string, string][] = [
  ['pen', '펜', 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'],
  ['pencil', '연필', 'M4 20l1.5-5L15 5.5l3.5 3.5L9 18.5zM5.5 15l3.5 3.5M13 7.5l3.5 3.5'],
  ['hl', '형광펜', 'M9 14l-3 3v3h3l3-3M9 14l7-9 4 4-8 8zM4 21h10'],
  ['erase', '지우개', 'M9 19l-5-5 9-9 7 7-7 7zM9 19h11M8 10l6 6'],
  ['lasso', '올가미', 'M12 4c-4.4 0-8 2.5-8 5.5S7.6 15 12 15s8-2.5 8-5.5S16.4 4 12 4M7 14.5c-1.5 1.5-1 3.5 1 3.5s2.5 1.5 1 3'],
]
const SHAPES: [Mode, string, string][] = [
  ['line', '직선', 'M5 19L19 5'],
  ['arrow', '화살표', 'M5 19L19 5M11 5h8v8'],
  ['rect', '사각형', 'M4 6h16v12H4z'],
  ['oval', '원', 'M12 5a8 7 0 1 0 0 14a8 7 0 1 0 0-14'],
]
const TIPS: Record<Mode, string> = {
  edit: '블록을 끌면 옮겨지고, 모서리나 가장자리를 당기면 크기가 바뀌고, 누르면 설정이 열려요.',
  link: '블록에서 끌어서 다른 블록 위에 놓으면 이어져요. 블록을 한 번 누르면 화살표가 포인터를 따라다녀요. 같은 두 블록을 다시 이으면 지워져요.',
  pen: '손가락이나 터치펜으로 캔버스 위에 바로 써요. 터치펜은 누르는 힘에 따라 굵기가 달라져요.',
  pencil: '연필은 조금 옅고, 누르는 힘에 따라 굵기가 부드럽게 달라져요.',
  hl: '형광펜은 비쳐 보여서 글자 위에 덧칠해도 글자가 보여요.',
  erase: '부분 지우기는 문지른 곳만, 획 지우기는 닿은 획을 통째로 지워요.',
  lasso: '그림을 빙 둘러 그리면 그 안의 획이 선택돼요. 획을 한 번 눌러도 선택돼요. 선택한 것은 끌어서 옮기고, 색을 바꾸고, 복제하거나 지울 수 있어요.',
  line: '끌어서 직선을 그려요.',
  arrow: '끌어서 화살표를 그려요. 끝나는 쪽에 화살촉이 생겨요.',
  rect: '끌어서 사각형을 그려요.',
  oval: '끌어서 원이나 타원을 그려요.',
}
const MAP_ICON = 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 9V4M12 20v-5M9 12H4M20 12h-5'
const UNDO = 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2'
const REDO = 'M15 7l5 5-5 5M20 12H10a5 5 0 0 0 0 10h2'

interface Props {
  mode: Mode
  mapOn: boolean
  zoom: number
  /** Colour and width of the pen in hand. */
  pen: { c: string; s: number }
  eraser: Eraser
  /** How many strokes the lasso holds. */
  picked: number
  canUndo: boolean
  canRedo: boolean
  /** 그리기 was pressed: take up the drawing tool used last. */
  onDraw(): void
  onAdd(type: BlockType): void
  onMode(m: Mode): void
  onPen(p: { c: string; s: number }): void
  onEraser(e: Eraser): void
  onClear(): void
  onUndo(): void
  onRedo(): void
  onPickedDelete(): void
  onPickedCopy(): void
  onMap(on: boolean): void
  onZoom(dir: -1 | 1): void
  exportMenu: ReactNode
}

/** How big the paper is shown, and a step either way. */
function Zoom({ zoom, onZoom }: { zoom: number; onZoom(dir: -1 | 1): void }) {
  return (
    <span className="zoom" role="group" aria-label="크기">
      <button type="button" onClick={() => onZoom(-1)} aria-label="축소">−</button>
      <span className="zv">{Math.round(zoom * 100)}%</span>
      <button type="button" onClick={() => onZoom(1)} aria-label="확대">+</button>
    </span>
  )
}

export function Toolbar(p: Props) {
  if (p.mapOn) {
    return (
      <div className="tools" role="toolbar" aria-label="도구">
        <button type="button" aria-pressed="true" onClick={() => p.onMap(false)}><Icon d={MAP_ICON} />맵 보기 끄기</button>
        <i className="sep" />
        <Zoom zoom={p.zoom} onZoom={p.onZoom} />
        <span className="mtip">노트 내용으로 자동으로 그린 마인드맵이에요. 노트에서 연결한 블록은 그 블록의 하위 항목으로 달려요. 가지를 누르면 노트의 그 블록으로 가요.</span>
      </div>
    )
  }
  const draw = isDraw(p.mode)
  const tools = (list: [Mode, string, string][]) =>
    list.map(([k, n, ic]) => (
      <button key={k} type="button" aria-pressed={p.mode === k} onClick={() => p.onMode(k)}><Icon d={ic} />{n}</button>
    ))
  const inking = draw && p.mode !== 'erase' && p.mode !== 'lasso'
  const custom = HEX.test(p.pen.c) && !PALETTE.some(([c]) => c === p.pen.c)
  const bar = (
    <div className="tools" role="toolbar" aria-label="도구">
      <span className="lbl">+ 추가</span>
      {(Object.keys(TYPES) as BlockType[]).map((k) => (
        <button key={k} type="button" onClick={() => p.onAdd(k)}><Icon d={TYPES[k].icon} />{TYPES[k].name}</button>
      ))}
      <i className="sep" />
      {tools([EDIT])}
      <button type="button" aria-pressed={draw} aria-expanded={draw} onClick={p.onDraw}><Icon d={DRAW_ICON} />그리기</button>
      {tools([LINK])}
      <i className="sep" />
      <button type="button" onClick={() => p.onMap(true)}><Icon d={MAP_ICON} />맵 보기</button>
      {p.exportMenu}
      <i className="sep" />
      <button type="button" className="ic" onClick={p.onUndo} disabled={!p.canUndo} aria-label="되돌리기" title="되돌리기 (Ctrl+Z)"><Icon d={UNDO} /></button>
      <button type="button" className="ic" onClick={p.onRedo} disabled={!p.canRedo} aria-label="다시 하기" title="다시 하기 (Ctrl+Shift+Z)"><Icon d={REDO} /></button>
      <Zoom zoom={p.zoom} onZoom={p.onZoom} />
      {!draw && <span className="mtip">{TIPS[p.mode]}</span>}
    </div>
  )
  if (!draw) return bar
  // Drawing opens two more bars: the tools, and the options of the tool in hand. The second is always there, so the paper does not jump when the tool changes.
  return (
    <>
      {bar}
      <div className="tools draw" role="toolbar" aria-label="그리기 도구">
        {tools(PENS)}
        <i className="sep" />
        {tools(SHAPES)}
      </div>
      <div className="tools opts" role="group" aria-label="도구 설정">
          {(inking || (p.mode === 'lasso' && p.picked > 0)) && (
          <span className="pal" role="group" aria-label={p.mode === 'lasso' ? '선택한 획의 색' : '펜 색'}>
            {PALETTE.map(([c, n]) => (
              <button key={c} type="button" className="pc" aria-pressed={inking && p.pen.c === c} aria-label={'펜 색 ' + n} title={n} style={{ background: inkColor(c) }} onClick={() => p.onPen({ ...p.pen, c })} />
            ))}
            <label className={'pc any' + (inking && custom ? ' on' : '')} title="다른 색" style={inking && custom ? { background: p.pen.c } : undefined}>
              <input type="color" aria-label="펜 색 직접 고르기" value={HEX.test(p.pen.c) ? p.pen.c : '#23262b'} onChange={(e) => p.onPen({ ...p.pen, c: e.target.value })} />
            </label>
          </span>
        )}
        {inking &&
          (p.mode === 'hl' ? HL_WIDTHS : PEN_WIDTHS).map((w) => (
            <button key={w} type="button" className="pw" aria-pressed={p.pen.s === w} aria-label={'펜 굵기 ' + w} onClick={() => p.onPen({ ...p.pen, s: w })}>
              <i style={{ width: Math.min(w, 11) * 2 + 2, height: Math.min(w, 11) * 2 + 2 }} />
            </button>
          ))}
        {p.mode === 'erase' && (
          <>
            <button type="button" aria-pressed={p.eraser === 'part'} onClick={() => p.onEraser('part')}>부분 지우기</button>
            <button type="button" aria-pressed={p.eraser === 'stroke'} onClick={() => p.onEraser('stroke')}>획 지우기</button>
            <button type="button" onClick={p.onClear}>모두 지우기</button>
          </>
        )}
        {p.mode === 'lasso' && p.picked > 0 && (
          <>
            <button type="button" onClick={p.onPickedCopy}>선택 복제</button>
            <button type="button" onClick={p.onPickedDelete}>선택 삭제</button>
          </>
        )}
        {p.mode === 'lasso' && p.picked === 0 && <span className="none">선택한 획이 없어요.</span>}
        <span className="mtip">{TIPS[p.mode]}</span>
      </div>
    </>
  )
}
