import type { CSSProperties } from 'react'
import { layoutMap } from '../lib/mindmap'
import type { Idea } from '../model/types'

/** The note redrawn as a tree. Pressing a branch reports its block so the note can open it. */
export function MindMap({ idea, color, zoom, onPick }: { idea: Idea; color: string; zoom: number; onPick: (blockId: number) => void }) {
  const m = layoutMap(idea)
  return (
    <div className="sizer" style={{ width: m.w * zoom, height: m.h * zoom }}>
      <div className="world map" style={{ width: m.w, height: m.h, transform: `scale(${zoom})` }}>
        <svg>
          <g fill="none" strokeLinecap="round" style={{ stroke: 'var(--mute)' }}>
            {m.paths.map((p, k) => (
              <path key={k} d={p.d} strokeWidth={p.width} />
            ))}
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: 'var(--accent)' }}>
            {m.links.map((l) => (
              <g key={l.a + '-' + l.b}>
                <path className="mlk" d={l.d} strokeWidth={2} strokeDasharray="6 5" />
                <path d={l.head} strokeWidth={2} />
              </g>
            ))}
          </g>
        </svg>
        <div className="mc" style={{ left: m.centre.x, top: m.centre.y, width: m.centre.w, borderColor: color }}>{m.centre.text}</div>
        {m.branches.map((b) => (
          <button
            key={b.id}
            type="button"
            className={'mb' + (b.depth > 0 ? ' sub' : '')}
            onClick={() => onPick(b.id)}
            style={{ left: b.x, top: b.y, width: b.w, ['--hl' as string]: `var(--${b.c})` } as CSSProperties}
          >
            {b.text}
          </button>
        ))}
        {m.leaves.map((l, k) => (
          <div key={k} className="mt" style={{ left: l.x, top: l.y, width: l.w, textAlign: l.align }}>{l.text}</div>
        ))}
      </div>
    </div>
  )
}
