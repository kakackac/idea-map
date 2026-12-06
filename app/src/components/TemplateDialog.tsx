import { type FormEvent, useMemo, useState } from 'react'
import { GROUP_NAMES, type NoteTemplate, noteFromTemplate, templatesFor } from '../model/noteTemplates'
import { TYPES } from '../model/templates'
import type { Idea, Sector } from '../model/types'
import { Modal } from './Modal'
import { NoteMini } from './NoteStatic'

/** What a template lays down, in a line: block titles, with the kind marked when it is not a memo. */
const outline = (t: NoteTemplate) => t.parts.map((p) => (p.type === 'text' ? (p.extra?.list === 'check' ? p.title + '(체크)' : p.title) : `${p.title}(${TYPES[p.type].name})`)).join(' · ')

/** A template as it will look on the paper, small. */
function Preview({ t, sector }: { t: NoteTemplate; sector: Sector }) {
  const idea = useMemo((): Idea => {
    let n = 0
    return { id: -1, s: sector.k, t: t.name, ...(noteFromTemplate(t.k, () => ++n) ?? { blocks: [], links: [] }), strokes: [] }
  }, [t, sector.k])
  return <NoteMini idea={idea} sector={sector} maxHeight={190} span={640} />
}

/** Pick one of the templates that suit this sector, shown as small pictures, then give the new note its title. */
export function TemplateDialog({ sector, onCreate, onClose }: { sector: Sector; onCreate: (title: string, template: string) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<NoteTemplate | null>(null)
  const [title, setTitle] = useState('')
  const fit = templatesFor(sector.tpl)
  /** The title starts as the template's name, selected, so it can be kept or typed over. */
  const pick = (t: NoteTemplate) => {
    setTitle(t.name)
    setPicked(t)
  }

  if (picked) {
    const submit = (e: FormEvent) => {
      e.preventDefault()
      if (title.trim()) onCreate(title.trim(), picked.k)
    }
    return (
      <Modal title={sector.name + ' 새 아이디어'} onClose={onClose}>
        <form onSubmit={submit}>
          <p className="note" style={{ margin: '0 0 10px' }}>템플릿: <b>{picked.name}</b> · {outline(picked)}</p>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="한 줄로 적어보세요" aria-label="아이디어 제목" required autoFocus onFocus={(e) => e.target.select()} maxLength={80} />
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
    <Modal title={sector.name + ' 템플릿'} onClose={onClose}>
      <p className="note" style={{ margin: '0 0 12px' }}>{GROUP_NAMES[sector.tpl]} 섹터에 맞는 템플릿이에요. 고르면 그 모양으로 새 노트가 만들어져요.</p>
      <div className="tgrid">
        {fit.map((t) => (
          <button key={t.k} type="button" className="tcard" onClick={() => pick(t)}>
            <Preview t={t} sector={sector} />
            <b>{t.name}</b>
            <span>{t.d}</span>
          </button>
        ))}
      </div>
      <div className="row">
        <button type="button" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
