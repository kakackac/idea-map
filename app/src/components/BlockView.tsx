import type { CSSProperties } from 'react'
import { HANDLES } from '../lib/layout'
import { FONTS } from '../model/templates'
import type { Block } from '../model/types'
import { BlockBody } from './BlockBody'

export function blockStyle(b: Block): CSSProperties {
  return {
    left: b.x ?? 0,
    top: b.y ?? 0,
    width: b.w,
    fontSize: Math.round(18 * (b.fs || 1)),
    fontFamily: FONTS[b.ff ?? 'hand']?.[1] ?? FONTS.hand[1],
    minHeight: b.mh || 0,
    ['--hl' as string]: `var(--${b.c})`,
  }
}

/** One block on the sheet. `handles` adds the eight resize grips for the editable canvas. */
export function BlockView({ block, handles, className, onCheck }: { block: Block; handles?: boolean; className?: string; onCheck?: (line: number) => void }) {
  return (
    <section className={'blk' + (className ? ' ' + className : '')} data-b={block.id} style={blockStyle(block)}>
      {block.title.trim() && <h3>{block.title}</h3>}
      <BlockBody block={block} onCheck={onCheck} />
      {handles && HANDLES.map((h) => <i key={h} className="rz" data-h={h} />)}
    </section>
  )
}
