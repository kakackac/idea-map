import { useState } from 'react'
import { Link } from 'react-router-dom'
import { type Theme, readTheme, saveTheme } from '../lib/theme'
import { useSession } from '../sync/session'
import { Modal } from './Modal'
import { statusSentence } from './syncText'

const WORD = '탈퇴'

const THEMES: [Theme, string][] = [
  ['system', '시스템 설정'],
  ['light', '라이트'],
  ['dark', '다크'],
]

/** Settings: the screen mode, and the account (who is signed in, whether everything is saved, signing out, deleting the account). */
export function SettingsDialog({ onClose, onLogin }: { onClose: () => void; onLogin: () => void }) {
  const available = useSession((s) => s.available)
  const [theme, setTheme] = useState<Theme>(readTheme)
  const user = useSession((s) => s.user)
  const status = useSession((s) => s.status)
  const pending = useSession((s) => s.pending)
  const [step, setStep] = useState<'main' | 'unsynced' | 'delete'>('main')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const signOut = async (force?: boolean) => {
    setBusy(true)
    const r = await useSession.getState().signOut(force)
    setBusy(false)
    if (r === 'unsynced') setStep('unsynced')
    else onClose()
  }
  const remove = async () => {
    setBusy(true)
    setFailed(false)
    const ok = await useSession.getState().deleteAccount()
    setBusy(false)
    if (ok) onClose()
    else setFailed(true)
  }

  if (step === 'unsynced') {
    return (
      <Modal title="로그아웃" onClose={onClose}>
        <p>아직 올라가지 않은 변경이 {pending}개 있어요. 지금 로그아웃하면 이 변경은 사라져요.</p>
        <div className="row">
          <button type="button" onClick={() => setStep('main')}>취소</button>
          <button type="button" disabled={busy} onClick={() => signOut(true)}>그래도 로그아웃</button>
        </div>
      </Modal>
    )
  }

  if (step === 'delete') {
    return (
      <Modal title="회원 탈퇴" onClose={onClose}>
        <p>계정과 서버에 저장된 모든 노트가 지워지고 되돌릴 수 없어요.</p>
        <p className="note">남기고 싶은 노트는 먼저 내보내기로 이미지나 PDF로 보관해 주세요. 이 기기의 노트도 함께 지워져요.</p>
        <label htmlFor="delWord">확인을 위해 "{WORD}"라고 적어 주세요</label>
        <input id="delWord" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        {failed && <p className="note" role="alert">탈퇴하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</p>}
        <div className="row">
          <button type="button" onClick={() => setStep('main')}>취소</button>
          <button type="button" className="danger" disabled={busy || typed.trim() !== WORD} onClick={remove}>탈퇴하기</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="설정" onClose={onClose}>
      <h3 className="sech" id="themeH">화면 모드</h3>
      <div className="seg" role="radiogroup" aria-labelledby="themeH">
        {THEMES.map(([k, n]) => (
          <label key={k} className={theme === k ? 'on' : ''}>
            <input
              type="radio"
              name="theme"
              checked={theme === k}
              onChange={() => {
                setTheme(k)
                saveTheme(k)
              }}
            />
            {n}
          </label>
        ))}
      </div>
      <p className="note">시스템 설정은 이 기기의 밝은 화면·어두운 화면 설정을 따라가요.</p>
      {available && (
        <>
          <h3 className="sech">계정</h3>
          {user ? (
            <>
              <p style={{ margin: '0 0 4px', overflowWrap: 'anywhere' }}>{user.email ?? '로그인됨'}</p>
              <p className="note" style={{ marginTop: 0 }}>{statusSentence(status, pending)}</p>
              <div className="row start">
                <button type="button" disabled={busy} onClick={() => signOut()}>로그아웃</button>
                <button type="button" onClick={() => setStep('delete')}>회원 탈퇴</button>
              </div>
            </>
          ) : (
            <>
              <p className="note" style={{ marginTop: 0 }}>로그인하면 다른 기기에서도 같은 노트를 볼 수 있어요.</p>
              <div className="row start">
                <button type="button" onClick={onLogin}>로그인</button>
              </div>
            </>
          )}
        </>
      )}
      <h3 className="sech">안내</h3>
      <ul className="setlist">
        <li><Link to="/legal" onClick={onClose}>이용약관 및 개인정보처리방침</Link></li>
      </ul>
      <div className="row">
        <button type="button" className="go" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
