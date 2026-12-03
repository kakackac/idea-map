import type { ReactNode } from 'react'
import { PEN_COLORS, PEN_WIDTHS, TYPES } from '../model/templates'
import type { BlockType, PenColor } from '../model/types'
import { Icon } from './Icon'

export type Mode = 'edit' | 'pen' | 'erase' | 'link'

const MODES: [Mode, string, string][] = [
  ['edit', '선택', 'M6 4l12 8-5 1 3 6-2 1-3-6-4 3z'],
  ['pen', '펜', 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3'],
  ['erase', '지우개', 'M9 19l-5-5 9-9 7 7-7 7zM9 19h11M8 10l6 6'],
  ['link', '연결', 'M4 12h13M13 7l5 5-5 5M2.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],
]
const TIPS: Record<Mode, string> = {
  edit: '블록을 끌면 옮겨지고, 모서리나 가장자리를 당기면 크기가 바뀌고, 누르면 설정이 열려요.',
  pen: '손가락이나 터치펜으로 캔버스 위에 바로 써요. 터치펜은 누르는 힘에 따라 굵기가 달라져요.',
  erase: '문지른 곳만 지워져요. 전부 지우려면 모두 지우기를 누르세요.',
  link: '블록에서 끌어서 다른 블록 위에 놓으면 이어져요. 블록을 한 번 누르면 화살표가 포인터를 따라다녀요. 같은 두 블록을 다시 이으면 지워져요.',
}
const PEN_NAMES: Record<PenColor, string> = { ink: '검정', red: '빨강', blue: '파랑', green: '초록' }
const MAP_ICON = 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 9V4M12 20v-5M9 12H4M20 12h-5'

interface Props {
  mode: Mode
  mapOn: boolean
  zoom: number
  pen: { c: PenColor; s: number }
  canUndo: boolean
  onAdd(type: BlockType): void
  onMode(m: Mode): void
  onPen(p: { c: PenColor; s: number }): void
  onClear(): void
  onUndo(): void
  onMap(on: boolean): void
  onZoom(dir: -1 | 1): void
  exportMenu: ReactNode
}

export function Toolbar(p: Props) {
  const zoom = (
    <span className="zoom">
      <button type="button" onClick={() => p.onZoom(-1)} aria-label="축소">−</button>
      <span className="zv">{Math.round(p.zoom * 100)}%</span>
      <button type="button" onClick={() => p.onZoom(1)} aria-label="확대">+</button>
    </span>
  )
  if (p.mapOn) {
    return (
      <div className="tools" role="toolbar" aria-label="도구">
        <button type="button" aria-pressed="true" onClick={() => p.onMap(false)}><Icon d={MAP_ICON} />맵 보기 끄기</button>
        <i className="sep" />
        {zoom}
        <span className="mtip">노트 내용으로 자동으로 그린 마인드맵이에요. 가지를 누르면 노트의 그 블록으로 가요.</span>
      </div>
    )
  }
  const ink = p.mode === 'pen' || p.mode === 'erase'
  return (
    <div className="tools" role="toolbar" aria-label="도구">
      <span>+ 추가</span>
      {(Object.keys(TYPES) as BlockType[]).map((k) => (
        <button key={k} type="button" onClick={() => p.onAdd(k)}><Icon d={TYPES[k].icon} />{TYPES[k].name}</button>
      ))}
      <i className="sep" />
      {MODES.map(([k, n, ic]) => (
        <button key={k} type="button" aria-pressed={p.mode === k} onClick={() => p.onMode(k)}><Icon d={ic} />{n}</button>
      ))}
      {p.mode === 'pen' && (
        <>
          {(Object.keys(PEN_COLORS) as PenColor[]).map((c) => (
            <button key={c} type="button" className="pc" aria-pressed={p.pen.c === c} aria-label={'펜 색 ' + PEN_NAMES[c]} style={{ background: PEN_COLORS[c] }} onClick={() => p.onPen({ ...p.pen, c })} />
          ))}
          {PEN_WIDTHS.map((w) => (
            <button key={w} type="button" className="pw" aria-pressed={p.pen.s === w} aria-label={'펜 굵기 ' + w} onClick={() => p.onPen({ ...p.pen, s: w })}>
              <i style={{ width: w * 2 + 2, height: w * 2 + 2 }} />
            </button>
          ))}
        </>
      )}
      {p.mode === 'erase' && <button type="button" onClick={p.onClear}>모두 지우기</button>}
      {ink && <button type="button" onClick={p.onUndo} disabled={!p.canUndo}>되돌리기</button>}
      <i className="sep" />
      <button type="button" onClick={() => p.onMap(true)}><Icon d={MAP_ICON} />맵 보기</button>
      {p.exportMenu}
      {zoom}
      <span className="mtip">{TIPS[p.mode]}</span>
    </div>
  )
}
