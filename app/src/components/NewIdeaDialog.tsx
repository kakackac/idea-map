import { type FormEvent, useState } from 'react'
import { Modal } from './Modal'

export function NewIdeaDialog({ sectorName, onCreate, onClose }: { sectorName: string; onCreate: (title: string) => void; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (title.trim()) onCreate(title.trim())
  }
  return (
    <Modal title={sectorName + ' 새 아이디어'} onClose={onClose}>
      <form onSubmit={submit}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="한 줄로 적어보세요" aria-label="아이디어 제목" required autoFocus maxLength={80} />
        <div className="row">
          <button type="button" onClick={onClose}>취소</button>
          <button className="go" type="submit">만들기</button>
        </div>
      </form>
    </Modal>
  )
}
