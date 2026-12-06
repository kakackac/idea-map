import { useState } from 'react'
import { useSession } from '../sync/session'
import { Icon } from './Icon'
import { LoginDialog } from './LoginDialog'
import { SettingsDialog } from './SettingsDialog'
import { statusLabel } from './syncText'

const GEAR = 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1'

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
