import { useState } from 'react'
import { useSession } from '../sync/session'
import { AccountDialog } from './AccountDialog'
import { LoginDialog } from './LoginDialog'
import { statusLabel } from './syncText'

/** In the header: 로그인 when signed out; when signed in, the saving status, opening the account dialog. */
export function AccountButton() {
  const available = useSession((s) => s.available)
  const user = useSession((s) => s.user)
  const status = useSession((s) => s.status)
  const pending = useSession((s) => s.pending)
  const [open, setOpen] = useState(false)
  if (!available) return null
  const trouble = status === 'offline' || status === 'error'
  return (
    <>
      <button type="button" className={'acct' + (trouble ? ' warn' : '')} onClick={() => setOpen(true)}>
        {user ? (
          <>
            <i aria-hidden="true" />
            {statusLabel(status, pending)}
          </>
        ) : (
          '로그인'
        )}
      </button>
      {open && (user ? <AccountDialog onClose={() => setOpen(false)} /> : <LoginDialog onClose={() => setOpen(false)} />)}
    </>
  )
}
