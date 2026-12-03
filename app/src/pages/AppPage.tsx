import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AccountButton } from '../components/AccountButton'
import { IdeaTabs } from '../components/IdeaTabs'
import { NewIdeaDialog } from '../components/NewIdeaDialog'
import { NoteView } from '../components/NoteView'
import { Overview } from '../components/Overview'
import { SectorDialog } from '../components/SectorDialog'
import { SectorNav } from '../components/SectorNav'
import { useStore } from '../store/store'
import { useSession } from '../sync/session'

/** The app itself: sectors across the top, the notes of the chosen sector, and one note open on its sheet. */
export function AppPage() {
  const { sectorKey, ideaId } = useParams()
  const nav = useNavigate()
  const sectors = useStore((s) => s.sectors)
  const ideas = useStore((s) => s.ideas)
  const saveFailed = useStore((s) => s.saveFailed)
  const setAside = useStore((s) => s.setAside)
  const signedIn = useSession((s) => !!s.user)
  const store = useStore.getState

  // The address decides what is shown; anything it names that no longer exists falls back to something that does.
  const sector = sectors.find((s) => s.k === sectorKey) ?? sectors.find((s) => s.k === 'dev') ?? sectors[0]
  const list = ideas.filter((i) => i.s === sector.k)
  const idea = sectorKey === sector.k ? (list.find((i) => String(i.id) === ideaId) ?? null) : null

  const [secDlg, setSecDlg] = useState<'new' | 'edit' | null>(null)
  const [newIdea, setNewIdea] = useState(false)
  const [armed, setArmed] = useState(false)
  const [startEdit, setStartEdit] = useState<{ idea: number; block: number } | null>(null)

  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  useEffect(() => setArmed(false), [idea?.id])

  const go = (k: string, id?: number) => nav(`/app/${k}${id == null ? '' : '/' + id}`)

  return (
    <div className="wrap">
      <div className="top">
        <h1><Link to="/">아이디어 정리 맵</Link></h1>
        <SectorNav sectors={sectors} ideas={ideas} current={sector.k} onPick={(k) => go(k)} onNew={() => setSecDlg('new')} />
        <AccountButton />
      </div>
      {saveFailed && <p className="notice" role="alert">저장 공간이 부족해 이 기기에 저장하지 못했어요. 사진을 줄이거나 내보내기로 보관해 주세요.</p>}
      {setAside && <p className="notice" role="status">저장돼 있던 노트를 읽지 못해 예시 노트로 시작했어요. 이전 데이터는 이 기기에 따로 보관해 두었어요.</p>}
      <IdeaTabs ideas={list} current={idea?.id ?? null} onAll={() => go(sector.k)} onPick={(id) => go(sector.k, id)} onNew={() => setNewIdea(true)} />

      {idea ? (
        <NoteView key={idea.id} idea={idea} sector={sector} startEditing={startEdit?.idea === idea.id ? startEdit.block : null} />
      ) : (
        <main className="sheet all">
          <Overview ideas={list} sector={sector} onPick={(id) => go(sector.k, id)} onNew={() => setNewIdea(true)} />
        </main>
      )}

      <div className="foot">
        <span>
          {idea ? '' : '노트를 누르면 열려요. '}
          {signedIn ? '노트는 이 기기와 계정에 저장돼요.' : '베타 버전이라 노트는 이 기기의 이 브라우저에만 저장돼요.'}
        </span>
        <span>
          {idea ? (
            <button
              type="button"
              onClick={() => {
                if (!armed) return setArmed(true)
                store().removeIdea(idea.id)
                go(sector.k)
              }}
            >
              {armed ? '한 번 더 누르면 삭제' : '이 아이디어 삭제'}
            </button>
          ) : (
            <button type="button" onClick={() => setSecDlg('edit')}>이 섹터 편집</button>
          )}
        </span>
        <nav aria-label="안내">
          <Link to="/privacy">개인정보처리방침</Link>
          <Link to="/terms">이용약관</Link>
        </nav>
      </div>

      {secDlg && (
        <SectorDialog
          key={secDlg + sector.k}
          sector={secDlg === 'edit' ? sector : null}
          noteCount={list.length}
          index={sectors.indexOf(sector)}
          total={sectors.length}
          onClose={() => setSecDlg(null)}
          onSave={(name, tpl) => {
            if (secDlg === 'edit') store().updateSector(sector.k, { name, tpl })
            else go(store().addSector(name, tpl))
            setSecDlg(null)
          }}
          onMove={(d) => store().moveSector(sector.k, d)}
          onDelete={() => {
            if (store().removeSector(sector.k)) {
              setSecDlg(null)
              go(store().sectors[0].k)
            }
          }}
        />
      )}
      {newIdea && (
        <NewIdeaDialog
          sectorName={sector.name}
          onClose={() => setNewIdea(false)}
          onCreate={(title) => {
            const id = store().addIdea(sector.k, title)
            const first = store().ideas.find((i) => i.id === id)?.blocks[0]
            if (first) setStartEdit({ idea: id, block: first.id })
            setNewIdea(false)
            go(sector.k, id)
          }}
        />
      )}
    </div>
  )
}
