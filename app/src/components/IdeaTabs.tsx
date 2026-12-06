import type { Idea } from '../model/types'
import { Icon } from './Icon'

const GEAR = 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0'

interface Props {
  ideas: Idea[]
  current: number | null
  onAll(): void
  onPick(id: number): void
  onNew(): void
  onTemplates(): void
  /** The settings mark on a note's tab was pressed. */
  onSettings(id: number): void
}

export function IdeaTabs({ ideas, current, onAll, onPick, onNew, onTemplates, onSettings }: Props) {
  return (
    <div className="ideas" role="tablist" aria-label="아이디어">
      <button type="button" role="tab" aria-selected={current === null} onClick={onAll}>전체 보기</button>
      {ideas.map((i) => (
        <span key={i.id} className={'itab' + (i.id === current ? ' on' : '')}>
          <button type="button" role="tab" aria-selected={i.id === current} onClick={() => onPick(i.id)}>{i.t}</button>
          <button type="button" className="set" aria-label={i.t + ' 노트 설정'} title="노트 설정" onClick={() => onSettings(i.id)}><Icon d={GEAR} /></button>
        </span>
      ))}
      <button type="button" role="tab" aria-selected={false} className="new" onClick={onNew}>+ 새 아이디어</button>
      <button type="button" role="tab" aria-selected={false} className="new" onClick={onTemplates} title="템플릿을 골라 새 노트 만들기">+ 템플릿</button>
    </div>
  )
}
