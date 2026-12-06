import type { Ref } from 'react'
import { strokeLook, strokeSegments } from '../lib/ink'
import type { Stroke } from '../model/types'

export function StrokeView({ stroke }: { stroke: Stroke }) {
  const look = strokeLook(stroke)
  return (
    <g className="stroke" style={{ stroke: look.color }} opacity={look.opacity === 1 ? undefined : look.opacity}>
      {strokeSegments(stroke).map((s, k) => (
        <path key={k} d={s.d} strokeWidth={Number(s.width.toFixed(2))} />
      ))}
    </g>
  )
}

interface Props {
  strokes: Stroke[]
  liveRef?: Ref<SVGGElement>
  /** The box round the strokes the lasso holds. */
  box?: { x: number; y: number; w: number; h: number } | null
  /** The lasso loop while it is being drawn. */
  loop?: [number, number][] | null
  zoom?: number
}

/** Pen ink, drawn above the blocks. `liveRef` is an empty group the canvas draws the stroke in progress into. */
export function InkLayer({ strokes, liveRef, box, loop, zoom = 1 }: Props) {
  const pad = 6 / zoom
  return (
    <svg className="ink">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((s, k) => (
          <StrokeView key={k} stroke={s} />
        ))}
        <g ref={liveRef} />
        {box && <rect className="picked" x={box.x - pad} y={box.y - pad} width={box.w + pad * 2} height={box.h + pad * 2} rx={6 / zoom} strokeWidth={2 / zoom} strokeDasharray={`${6 / zoom} ${5 / zoom}`} />}
        {loop && loop.length > 1 && <path className="loop" d={loop.map((q, j) => `${j ? 'L' : 'M'}${q[0]} ${q[1]}`).join(' ')} strokeWidth={1.5 / zoom} strokeDasharray={`${5 / zoom} ${5 / zoom}`} />}
      </g>
    </svg>
  )
}
