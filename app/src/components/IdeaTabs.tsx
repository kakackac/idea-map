import type { Idea } from '../model/types'

export function IdeaTabs({ ideas, current, onAll, onPick, onNew, onTemplates }: { ideas: Idea[]; current: number | null; onAll: () => void; onPick: (id: number) => void; onNew: () => void; onTemplates: () => void }) {
  return (
    <div className="ideas" role="tablist" aria-label="아이디어">
      <button type="button" role="tab" aria-selected={current === null} onClick={onAll}>전체 보기</button>
      {ideas.map((i) => (
        <button key={i.id} type="button" role="tab" aria-selected={i.id === current} onClick={() => onPick(i.id)}>{i.t}</button>
      ))}
      <button type="button" role="tab" aria-selected={false} className="new" onClick={onNew}>+ 새 아이디어</button>
      <button type="button" role="tab" aria-selected={false} className="new" onClick={onTemplates} title="템플릿을 골라 새 노트 만들기">템플릿</button>
    </div>
  )
}
