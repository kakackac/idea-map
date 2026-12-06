import { useEffect, useState } from 'react'
import { PAPER_PATTERNS, PAPER_TINTS } from '../model/templates'
import { useStore } from '../store/store'
import { Modal } from './Modal'

/** Settings of one note: the pattern and the colour of its paper (changes show at once), and deleting the note. */
export function NoteSettingsDialog({ ideaId, onClose, onDelete }: { ideaId: number; onClose: () => void; onDelete: () => void }) {
  const idea = useStore((s) => s.ideas.find((i) => i.id === ideaId))
  const [armed, setArmed] = useState(false)
  // The second press has to come soon, or the button goes back to asking.
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  if (!idea) return null
  const bg = idea.bg ?? 'grid'
  const paper = idea.paper ?? 'white'
  const set = useStore.getState().setIdeaLook
  return (
    <Modal title="노트 설정" onClose={onClose}>
      <p className="note" style={{ margin: '0 0 4px', overflowWrap: 'anywhere' }}>{idea.t}</p>
      <h3 className="sech" id="bgH">배경 무늬</h3>
      <div className="swatches" role="radiogroup" aria-labelledby="bgH">
        {PAPER_PATTERNS.map(([k, n]) => (
          <label key={k} className={bg === k ? 'on' : ''}>
            <input type="radio" name="bg" checked={bg === k} onChange={() => set(ideaId, { bg: k })} />
            <i className="world" data-bg={k} data-paper={idea.paper} />
            {n}
          </label>
        ))}
      </div>
      <h3 className="sech" id="paperH">종이 색</h3>
      <div className="swatches" role="radiogroup" aria-labelledby="paperH">
        {PAPER_TINTS.map(([k, n]) => (
          <label key={k} className={paper === k ? 'on' : ''}>
            <input type="radio" name="paper" checked={paper === k} onChange={() => set(ideaId, { paper: k })} />
            <i className="world" data-bg="plain" data-paper={k} />
            {n}
          </label>
        ))}
      </div>
      <p className="note">배경은 이 노트에만 적용되고, 내보낸 이미지와 PDF에도 그대로 나와요.</p>
      <h3 className="sech">삭제</h3>
      <p className="note" style={{ marginTop: 0 }}>이 노트와 그 안의 블록, 그림이 모두 지워지고 되돌릴 수 없어요.</p>
      <div className="row start">
        <button type="button" className={armed ? 'danger' : ''} onClick={() => (armed ? onDelete() : setArmed(true))}>{armed ? '한 번 더 누르면 삭제' : '이 아이디어 삭제'}</button>
      </div>
      <div className="row">
        <button type="button" className="go" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
