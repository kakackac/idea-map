import type { Sector } from '../model/types'

/** The note's big handwritten title with its sector tag and a squiggle underline. */
export function NoteTitle({ title, sector }: { title: string; sector: Pick<Sector, 'name' | 'c'> }) {
  return (
    <h2 className="ttl">
      {title}
      <span className="tag" style={{ color: sector.c }}>{sector.name}</span>
      <svg viewBox="0 0 360 14" preserveAspectRatio="none">
        <path d="M2 8c20-8 40 8 60 0s40-8 60 0 40 8 60 0 40-8 60 0 40 8 60 0 30-6 56-2" fill="none" stroke={sector.c} strokeWidth="3" strokeLinecap="round" />
      </svg>
    </h2>
  )
}
