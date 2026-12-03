import type { Idea, Sector } from '../model/types'

export function SectorNav({ sectors, ideas, current, onPick, onNew }: { sectors: Sector[]; ideas: Idea[]; current: string; onPick: (k: string) => void; onNew: () => void }) {
  return (
    <nav className="sectors" aria-label="섹터">
      {sectors.map((s) => (
        <button key={s.k} type="button" aria-current={s.k === current ? 'page' : undefined} onClick={() => onPick(s.k)}>
          <i style={{ background: s.c }} />
          {s.name + ' ' + ideas.filter((i) => i.s === s.k).length}
        </button>
      ))}
      <button type="button" className="new" onClick={onNew}>+ 섹터</button>
    </nav>
  )
}
