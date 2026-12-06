import type { Idea, Sector } from '../model/types'
import { Icon } from './Icon'

export function SectorNav({ sectors, ideas, current, onPick, onNew, onEdit }: { sectors: Sector[]; ideas: Idea[]; current: string; onPick: (k: string) => void; onNew: () => void; onEdit: () => void }) {
  return (
    <nav className="sectors" aria-label="섹터">
      {sectors.map((s) => (
        <span key={s.k} className="sec">
          <button type="button" aria-current={s.k === current ? 'page' : undefined} onClick={() => onPick(s.k)}>
            <i style={{ background: s.c }} />
            {s.name + ' ' + ideas.filter((i) => i.s === s.k).length}
          </button>
          {s.k === current && (
            <button type="button" className="edit" aria-label={s.name + ' 섹터 편집'} title="섹터 편집·삭제" onClick={onEdit}><Icon d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></button>
          )}
        </span>
      ))}
      <button type="button" className="new" onClick={onNew}>+ 섹터</button>
    </nav>
  )
}
