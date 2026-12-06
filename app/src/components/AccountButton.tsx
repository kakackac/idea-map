import { useState } from 'react'
import { useSession } from '../sync/session'
import { Icon } from './Icon'
import { LoginDialog } from './LoginDialog'
import { SettingsDialog } from './SettingsDialog'
import { statusLabel } from './syncText'

const GEAR = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'

/**
 * In the header. Signed in: whose account it is and the saving status, opening settings (screen mode and account).
 * Signed out: 로그인, and a 설정 button beside it. Without a server only 설정.
 */
export function AccountButton() {
  const available = useSession((s) => s.available)
  const user = useSession((s) => s.user)
  const status = useSession((s) => s.status)
  const pending = useSession((s) => s.pending)
  const [open, setOpen] = useState<'settings' | 'login' | null>(null)
  const trouble = status === 'offline' || status === 'error'
  const close = () => setOpen(null)
  return (
    <>
      {available && user ? (
        <button type="button" className={'acct' + (trouble ? ' warn' : '')} onClick={() => setOpen('settings')} title="설정">
          <b className="avatar" aria-hidden="true">{(user.email ?? '나').trim().charAt(0).toUpperCase()}</b>
          <span className="who">{user.email ?? '내 계정'}</span>
          <span className="state">
            <i aria-hidden="true" />
            {statusLabel(status, pending)}
          </span>
        </button>
      ) : (
        <>
          {available && <button type="button" className="acct" onClick={() => setOpen('login')}>로그인</button>}
          <button type="button" className="gear" aria-label="설정" title="설정" onClick={() => setOpen('settings')}><Icon d={GEAR} /></button>
        </>
      )}
      {open === 'settings' && <SettingsDialog onClose={close} onLogin={() => setOpen('login')} />}
      {open === 'login' && <LoginDialog onClose={close} />}
    </>
  )
}
