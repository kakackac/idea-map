import { useState } from 'react'
import { Link } from 'react-router-dom'
import { type Provider, useSession } from '../sync/session'
import { Modal } from './Modal'

const PROVIDERS: [Provider, string, string][] = [
  ['google', 'Google로 계속하기', '#4285f4'],
  ['apple', 'Apple로 계속하기', '#000000'],
  ['kakao', '카카오로 계속하기', '#fee500'],
  ['custom:naver', '네이버로 계속하기', '#03c75a'],
]

export function LoginDialog({ onClose }: { onClose: () => void }) {
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const go = async (p: Provider) => {
    setFailed(false)
    setBusy(true)
    try {
      // On success the browser leaves for the provider's page and comes back signed in.
      await useSession.getState().signIn(p)
    } catch (err) {
      console.error(err)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title="로그인" onClose={onClose}>
      <p className="note" style={{ fontSize: 15, margin: '0 0 12px' }}>
        로그인하면 다른 기기에서도 같은 노트를 볼 수 있어요. 로그인하지 않아도 이 기기에서는 계속 쓸 수 있어요.
      </p>
      <div className="pickl">
        {PROVIDERS.map(([p, label, color]) => (
          <button key={p} type="button" className="prov" disabled={busy} onClick={() => go(p)}>
            <i style={{ background: color }} />
            {label}
          </button>
        ))}
      </div>
      {failed && <p className="note" role="alert">로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.</p>}
      <p className="note">
        로그인하면 <Link to="/terms" onClick={onClose}>이용약관</Link>과 <Link to="/privacy" onClick={onClose}>개인정보처리방침</Link>에 동의하는 것으로 봐요.
      </p>
      <div className="row">
        <button type="button" onClick={onClose}>닫기</button>
      </div>
    </Modal>
  )
}
