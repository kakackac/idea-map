import { chartRows } from '../lib/chart'
import { formatNum } from '../lib/table'
import { COLORS, TYPES } from '../model/templates'
import type { Block } from '../model/types'

/** A hand-drawn looking bar, line or pie chart from a block's name/number rows. */
export function ChartView({ block }: { block: Block }) {
  const rows = chartRows(block.rows)
  if (!rows.length) return <div className="hint">{TYPES.chart.tip}</div>
  const mx = Math.max(...rows.map((r) => Math.abs(r[1]))) || 1

  if (block.kind === 'line') {
    const n = rows.length
    const X = (k: number) => (n > 1 ? 22 + k * (196 / (n - 1)) : 120)
    const Y = (v: number) => 96 - (Math.max(0, v) / mx) * 72
    const d = rows.map((r, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(r[1]).toFixed(1)).join(' ')
    return (
      <svg className="cht" viewBox="0 0 240 124">
        <path d="M10 96H232" style={{ stroke: 'var(--mute)' }} strokeWidth="1.5" />
        <path d={d} fill="none" style={{ stroke: 'var(--ink)' }} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {rows.map((r, k) => (
          <g key={k}>
            <circle cx={X(k).toFixed(1)} cy={Y(r[1]).toFixed(1)} r="4.5" style={{ fill: 'var(--hl)', stroke: 'var(--ink)' }} strokeWidth="2" />
            <text x={X(k).toFixed(1)} y={(Y(r[1]) - 9).toFixed(1)} textAnchor="middle">{formatNum(r[1])}</text>
            <text x={X(k).toFixed(1)} y="112" textAnchor="middle">{r[0]}</text>
          </g>
        ))}
      </svg>
    )
  }

  if (block.kind === 'pie') {
    const pos = rows.filter((r) => r[1] > 0)
    const tot = pos.reduce((a, r) => a + r[1], 0) || 1
    let a0 = -Math.PI / 2
    const col = (k: number) => `var(--${COLORS[k % COLORS.length]})`
    return (
      <div className="pie">
        <svg viewBox="-52 -52 104 104">
          {pos.map((r, k) => {
            const a1 = a0 + (r[1] / tot) * Math.PI * 2
            const style = { fill: col(k), stroke: 'var(--ink)' }
            const el =
              pos.length === 1 ? (
                <circle key={k} r="48" style={style} strokeWidth="2" />
              ) : (
                <path
                  key={k}
                  d={`M0 0L${(48 * Math.cos(a0)).toFixed(2)} ${(48 * Math.sin(a0)).toFixed(2)}A48 48 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${(48 * Math.cos(a1)).toFixed(2)} ${(48 * Math.sin(a1)).toFixed(2)}Z`}
                  style={style}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              )
            a0 = a1
            return el
          })}
        </svg>
        <ul>
          {pos.map((r, k) => (
            <li key={k}>
              <i style={{ background: col(k) }} />
              {`${r[0]} ${Math.round((r[1] / tot) * 100)}%`}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="bars">
      {rows.map((r, k) => (
        <BarRow key={k} name={r[0]} value={r[1]} pct={Math.max(3, (Math.abs(r[1]) / mx) * 100)} />
      ))}
    </div>
  )
}

function BarRow({ name, value, pct }: { name: string; value: number; pct: number }) {
  return (
    <>
      <span>{name}</span>
      <span>
        <i style={{ width: pct + '%' }} />
      </span>
      <em>{formatNum(value)}</em>
    </>
  )
}
