import { type FormEvent, useState } from 'react'
import { TEMPLATES } from '../model/templates'
import type { Sector, TemplateKey } from '../model/types'
import { Modal } from './Modal'

interface Props {
  /** The sector being edited, or null for a new one. */
  sector: Sector | null
  noteCount: number
  index: number
  total: number
  onSave(name: string, tpl: TemplateKey): void
  onMove(dir: -1 | 1): void
  onDelete(): void
  onClose(): void
}

export function SectorDialog({ sector, noteCount, index, total, onSave, onMove, onDelete, onClose }: Props) {
  const [name, setName] = useState(sector?.name ?? '')
  const [tpl, setTpl] = useState<TemplateKey>(sector?.tpl ?? 'free')
  const [asking, setAsking] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onSave(name.trim(), tpl)
  }
  const note = !sector
    ? '템플릿의 질문 블록이 새 노트에 미리 놓여요.'
    : noteCount
      ? `노트 ${noteCount}개가 들어 있어요. 템플릿을 바꾸면 새로 만드는 노트부터 적용돼요.`
      : '템플릿은 새로 만드는 노트에 적용돼요.'
  if (sector && asking) {
    return (
      <Modal title="섹터 삭제" onClose={onClose}>
        <p style={{ margin: 0 }}>
          {noteCount ? `"${sector.name}" 섹터와 그 안의 노트 ${noteCount}개가 함께 지워지고 되돌릴 수 없어요.` : `"${sector.name}" 섹터를 지워요. 안에 노트는 없어요.`}
        </p>
        {noteCount > 0 && <p className="note">남기고 싶은 노트는 먼저 내보내기로 이미지나 PDF로 보관해 주세요.</p>}
        <div className="row">
          <button type="button" onClick={() => setAsking(false)}>취소</button>
          <button type="button" className="danger" onClick={onDelete}>{noteCount ? `노트 ${noteCount}개와 함께 삭제` : '삭제'}</button>
        </div>
      </Modal>
    )
  }
  return (
    <Modal title={sector ? '섹터 편집' : '새 섹터'} onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor="secName">섹터 이름</label>
        <input id="secName" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 유튜브, 소설, 여행" required autoFocus maxLength={30} />
        <label htmlFor="secTpl">질문 템플릿</label>
        <select id="secTpl" value={tpl} onChange={(e) => setTpl(e.target.value as TemplateKey)}>
          {(Object.keys(TEMPLATES) as TemplateKey[]).map((t) => (
            <option key={t} value={t}>{TEMPLATES[t].name}</option>
          ))}
        </select>
        <p className="note">{note}</p>
        <div className="row">
          {sector && (
            <>
              <button type="button" onClick={() => onMove(-1)} disabled={index === 0}>← 앞으로</button>
              <button type="button" onClick={() => onMove(1)} disabled={index === total - 1}>뒤로 →</button>
              <button type="button" onClick={() => setAsking(true)} disabled={total < 2} title={total < 2 ? '마지막 섹터는 지울 수 없어요' : undefined}>섹터 삭제</button>
            </>
          )}
          <button type="button" onClick={onClose}>취소</button>
          <button className="go" type="submit">저장</button>
        </div>
      </form>
    </Modal>
  )
}
