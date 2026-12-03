import type { Idea, Sector } from '../model/types'
import { NoteMini } from './NoteStatic'

/** Every note of a sector at a glance, as miniature sheets. */
export function Overview({ ideas, sector, onPick, onNew }: { ideas: Idea[]; sector: Sector; onPick: (id: number) => void; onNew: () => void }) {
  return (
    <div className="over">
      {ideas.map((i) => (
        <button key={i.id} type="button" className="card" onClick={() => onPick(i.id)} aria-label={i.t + ' 열기'}>
          <NoteMini idea={i} sector={sector} />
          <b>{i.t}</b>
        </button>
      ))}
      <button type="button" className="card add" onClick={onNew}>+ 새 아이디어</button>
    </div>
  )
}
