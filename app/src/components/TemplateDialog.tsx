import { type FormEvent, useState } from 'react'
import { GROUP_NAMES, type NoteTemplate, templatesFor } from '../model/noteTemplates'
import { TYPES } from '../model/templates'
import type { Sector, TemplateKey } from '../model/types'
import { Modal } from './Modal'

/** What a template lays down, in a line: block titles, with the kind marked when it is not a memo. */
const outline = (t: NoteTemplate) => t.parts.map((p) => (p.type === 'text' ? (p.extra?.list === 'check' ? p.title + '(체크)' : p.title) : `${p.title}(${TYPES[p.type].name})`)).join(' · ')

function List({ items, onPick }: { items: NoteTemplate[]; onPick: (t: NoteTemplate) => void }) {
  return (
    <div className="pickl tpls">
      {items.map((t) => (
        <button key={t.k} type="button" onClick={() => onPick(t)}>
          <b>{t.name}</b>
          <span>{t.d}</span>
          <small>{outline(t)}</small>
        </button>
      ))}
    </div>
  )
}

/** Pick a template for a new note in this sector (the ones that suit the sector first), then give the note its title. */
export function TemplateDialog({ sector, onCreate, onClose }: { sector: Sector; onCreate: (title: string, template: string) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<NoteTemplate | null>(null)
  const [title, setTitle] = useState('')
  const { fit, rest } = templatesFor(sector.tpl)
  const groups = (Object.keys(GROUP_NAMES) as TemplateKey[]).filter((g) => g !== sector.tpl)

  if (picked) {
    const submit = (e: FormEvent) => {
      e.preventDefault()
      if (title.trim()) onCreate(title.trim(), picked.k)
    }
    return (
      <Modal title={sector.name + ' 새 아이디어'} onClose={onClose}>
        <form onSubmit={submit}>
          <p className="note" style={{ margin: '0 0 10px' }}>템플릿: <b>{picked.name}</b> · {outline(picked)}</p>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="한 줄로 적어보세요" aria-label="아이디어 제목" required autoFocus maxLength={80} />
          <div className="row">
            <button type="button" onClick={() => setPicked(null)}>다른 템플릿</button>
            <button type="button" onClick={onClose}>취소</button>
            <button className="go" type="submit">만들기</button>
          </div>
        </form>
      </Modal>
    )
  }
  return (
    <Modal title="템플릿 고르기" onClose={onClose}>
      <p className="note" style={{ margin: '0 0 4px' }}>{sector.name} 섹터에 새 노트를 만들어요. 이 섹터에 맞는 템플릿이 먼저 나와요.</p>
      <h3 className="sech">{GROUP_NAMES[sector.tpl]}</h3>
      <List items={fit} onPick={setPicked} />
      {groups.map((g) => (
        <section key={g}>
          <h3 className="sech">{GROUP_NAMES[g]}</h3>
          <List items={rest.filter((t) => t.group === g)} onPick={setPicked} />
        </section>
      ))}
      <div className="row">
        <button type="button" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
