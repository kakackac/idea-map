import { calc } from '../lib/calc'
import { listOf } from '../lib/list'
import { plain, richToHtml } from '../lib/richText'
import { formatNum, sumRow } from '../lib/table'
import { safeUrl } from '../lib/url'
import { TYPES } from '../model/templates'
import type { Block } from '../model/types'
import { ChartView } from './ChartView'

/** The read-only inside of a block, for every block type. */
export function BlockBody({ block: b, onCheck }: { block: Block; onCheck?: (line: number) => void }) {
  const L = b.lines ?? []
  if (b.type === 'chart') return <ChartView block={b} />

  if (b.type === 'table') {
    const C = b.cells?.length && b.cells[0]?.length ? b.cells : [['']]
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>{C[0].map((c, k) => <th key={k}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {C.slice(1).map((r, j) => (
              <tr key={j}>{C[0].map((_, k) => <td key={k}>{r[k] ?? ''}</td>)}</tr>
            ))}
          </tbody>
          {b.sum && (
            <tfoot>
              <tr>{sumRow(C).map((c, k) => <td key={k}>{c}</td>)}</tr>
            </tfoot>
          )}
        </table>
      </div>
    )
  }

  if (b.type === 'image') {
    if (!b.src) return <div className="hint">눌러서 사진을 골라주세요</div>
    return (
      <div className="pic">
        <img src={b.src} alt={b.title} draggable={false} />
        {L.length > 0 && <div className="cap">{L.join(' ')}</div>}
      </div>
    )
  }

  if (!L.length) return <div className="hint">{b.hint || TYPES[b.type].tip}</div>

  if (b.type === 'math') {
    return (
      <div className="math">
        {L.map((x, k) => {
          const v = calc(x)
          return (
            <div key={k}>
              {x}
              {v !== null && <> = <b>{formatNum(v)}</b></>}
            </div>
          )
        })}
      </div>
    )
  }

  if (b.type === 'link') {
    const u = safeUrl(L[0])
    const notes = L.slice(u ? 1 : 0)
    return (
      <>
        {u ? (
          <a className="vid" href={u.href} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 34 26">
              <rect x="1.5" y="1.5" width="31" height="23" rx="6" fill="#ef4444" stroke="currentColor" strokeWidth="2" />
              <path d="M14 8v10l8-5z" fill="#fff" />
            </svg>
            <span>
              {b.name || '열어 보기'}<small>{u.hostname.replace(/^www\./, '')}</small>
            </span>
          </a>
        ) : (
          <div className="hint">첫 줄에 https:// 로 시작하는 주소를 넣어주세요</div>
        )}
        {notes.length > 0 && <ul>{notes.map((x, k) => <li key={k}>{x}</li>)}</ul>}
      </>
    )
  }

  // Memo lines carry the three markers; richToHtml escapes the text before adding their tags.
  const items = L.map((x, k) => <li key={k} dangerouslySetInnerHTML={{ __html: richToHtml(x) }} />)
  const list = listOf(b)
  if (list === 'num') return <ol>{items}</ol>
  if (list === 'check') {
    return (
      <ul className="check">
        {L.map((x, k) => (
          <li key={k} className={b.checks?.[k] ? 'on' : undefined}>
            {/* On the sheet a press is handled by the canvas (it must tell a tap from a drag); the click here is the keyboard's. */}
            <button type="button" className="ck" role="checkbox" aria-checked={!!b.checks?.[k]} aria-label={plain(x)} data-ck={k} onClick={(e) => e.detail === 0 && onCheck?.(k)} />
            <span dangerouslySetInnerHTML={{ __html: richToHtml(x) }} />
          </li>
        ))}
      </ul>
    )
  }
  return <ul className={list === 'none' ? 'plain' : list === 'dash' ? 'dash' : undefined}>{items}</ul>
}
