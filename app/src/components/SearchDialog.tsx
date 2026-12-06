import { useMemo, useState } from 'react'
import { type Hit, searchNotes } from '../lib/search'
import { useStore } from '../store/store'
import { Modal } from './Modal'

/** Shows the matched words in the line, a little before and after, with the match marked. */
function Snippet({ text, q }: { text: string; q: string }) {
  const at = text.toLowerCase().indexOf(q.toLowerCase())
  if (at < 0) return <>{text}</>
  const from = Math.max(0, at - 24)
  return (
    <>
      {from > 0 && '…'}
      {text.slice(from, at)}
      <mark>{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length, at + q.length + 60)}
      {text.length > at + q.length + 60 && '…'}
    </>
  )
}

/** Search across every note in every sector. Picking a result opens that note at the block. */
export function SearchDialog({ onClose, onPick }: { onClose: () => void; onPick: (hit: Hit) => void }) {
  const sectors = useStore((s) => s.sectors)
  const ideas = useStore((s) => s.ideas)
  const [q, setQ] = useState('')
  const word = q.trim()
  const hits = useMemo(() => searchNotes({ sectors, ideas }, word), [sectors, ideas, word])
  return (
    <Modal title="검색" onClose={onClose}>
      <input type="search" className="sq" aria-label="노트 검색" placeholder="모든 노트에서 찾을 말" autoFocus value={q} onChange={(e) => setQ(e.target.value)} />
      {word && !hits.length && <p className="note">찾은 것이 없어요.</p>}
      {!word && <p className="note">메모, 표, 그래프, 링크 제목과 노트 제목에서 찾아요. 손글씨는 찾지 못해요.</p>}
      {hits.length > 0 && (
        <ul className="hits">
          {hits.map((h) => {
            const sec = sectors.find((s) => s.k === h.sector)
            return (
              <li key={h.ideaId + ':' + h.blockId}>
                <button type="button" onClick={() => onPick(h)}>
                  <span className="ht"><Snippet text={h.text} q={word} /></span>
                  <small>
                    <i style={{ background: sec?.c }} />
                    {sec?.name} · {h.idea}
                    {h.blockId !== null && h.where !== h.text ? ' · ' + h.where : ''}
                  </small>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {hits.length >= 50 && <p className="note">처음 50개만 보여요. 말을 더 적어 좁혀 보세요.</p>}
      <div className="row">
        <button type="button" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
