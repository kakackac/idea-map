import { type KeyboardEvent, useRef } from 'react'

/** Trims every cell and pads short rows to the width of the first. */
export function trimGrid(v: string[][]): string[][] {
  const n = v[0]?.length ?? 0
  return v.map((r) => Array.from({ length: n }, (_, c) => String(r[c] ?? '').trim()))
}

/** Cell-by-cell editing for a table (first row is the header) or for a chart's name/number pairs. */
export function GridEditor({ mode, value, onChange }: { mode: 'table' | 'chart'; value: string[][]; onChange: (v: string[][]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const n = value[0]?.length ?? 1
  const table = mode === 'table'
  const setCell = (r: number, c: number, s: string) => onChange(value.map((row, ri) => (ri === r ? row.map((x, ci) => (ci === c ? s : x)) : row)))
  const onKey = (e: KeyboardEvent<HTMLInputElement>, r: number, c: number) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    box.current?.querySelector<HTMLInputElement>(`[data-r="${r + 1}"][data-c="${c}"]`)?.focus()
  }
  const minRows = table ? 2 : 1
  return (
    <>
      <div className="grid" ref={box} style={{ gridTemplateColumns: table ? `repeat(${n},minmax(56px,1fr))` : 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        {value.map((row, r) =>
          Array.from({ length: n }, (_, c) => (
            <input
              key={r + '-' + c}
              type="text"
              className={table && r === 0 ? 'hd' : undefined}
              inputMode={!table && c === 1 ? 'decimal' : undefined}
              placeholder={table ? undefined : c === 0 ? '이름' : '숫자'}
              aria-label={table ? `${r + 1}줄 ${c + 1}칸` : `${r + 1}번 ${c === 0 ? '이름' : '숫자'}`}
              data-r={r}
              data-c={c}
              value={row[c] ?? ''}
              onChange={(e) => setCell(r, c, e.target.value)}
              onKeyDown={(e) => onKey(e, r, c)}
            />
          )),
        )}
      </div>
      <div className="row">
        <button type="button" onClick={() => onChange([...value, Array(n).fill('')])}>{table ? '줄 +' : '항목 +'}</button>
        <button type="button" onClick={() => value.length > minRows && onChange(value.slice(0, -1))}>{table ? '줄 −' : '항목 −'}</button>
        {table && (
          <>
            <button type="button" onClick={() => onChange(value.map((r) => [...r, '']))}>칸 +</button>
            <button type="button" onClick={() => n > 1 && onChange(value.map((r) => r.slice(0, -1)))}>칸 −</button>
          </>
        )}
      </div>
    </>
  )
}
