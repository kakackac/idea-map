import { linkPath, tempLinkPath } from '../lib/geometry'
import type { Idea } from '../model/types'

/** Arrows between blocks. Sits before the blocks in the DOM so blocks cover the arrows, never the reverse. */
export function LinksLayer({ idea, temp }: { idea: Idea; temp?: { from: number; pt: [number, number] } | null }) {
  const by = (id: number) => idea.blocks.find((b) => b.id === id)
  const mid = 'ah' + idea.id
  const from = temp ? by(temp.from) : undefined
  const tempD = temp && from ? tempLinkPath(from, temp.pt) : null
  return (
    <svg className="links">
      <defs>
        <marker id={mid} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M2 2l8 4-8 4" fill="none" style={{ stroke: 'var(--mute)' }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>
      <g fill="none" strokeLinecap="round" style={{ stroke: 'var(--mute)' }} strokeWidth="2.5">
        {idea.links.map((l) => {
          const A = by(l.a)
          const B = by(l.b)
          return A && B ? <path key={l.a + '-' + l.b} className="lk" markerEnd={`url(#${mid})`} d={linkPath(A, B)} /> : null
        })}
        {tempD && <path className="lk-temp" markerEnd={`url(#${mid})`} strokeDasharray="7 6" style={{ stroke: 'var(--accent)' }} d={tempD} />}
      </g>
    </svg>
  )
}
