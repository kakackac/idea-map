import type { Ref } from 'react'
import { strokeSegments } from '../lib/ink'
import { PEN_COLORS } from '../model/templates'
import type { Stroke } from '../model/types'

export function StrokeView({ stroke }: { stroke: Stroke }) {
  return (
    <g className="stroke" style={{ stroke: PEN_COLORS[stroke.c] ?? PEN_COLORS.ink }}>
      {strokeSegments(stroke).map((s, k) => (
        <path key={k} d={s.d} strokeWidth={Number(s.width.toFixed(2))} />
      ))}
    </g>
  )
}

/** Pen ink, drawn above the blocks. `liveRef` is an empty group the canvas draws the stroke in progress into. */
export function InkLayer({ strokes, liveRef }: { strokes: Stroke[]; liveRef?: Ref<SVGGElement> }) {
  return (
    <svg className="ink">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((s, k) => (
          <StrokeView key={k} stroke={s} />
        ))}
        <g ref={liveRef} />
      </g>
    </svg>
  )
}
