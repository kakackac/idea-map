import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { useSession } from '../sync/session'
import { AccountButton } from './AccountButton'

const base = useSession.getState()
afterEach(() => useSession.setState(base, true))
const show = () =>
  render(
    <MemoryRouter>
      <AccountButton />
    </MemoryRouter>,
  )
const me = { id: 'u1', email: 'me@example.com' }

test('without a server there is no sign-in, but settings are still there', async () => {
  useSession.setState({ available: false })
  show()
  expect(screen.queryByRole('button', { name: '로그인' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: '설정' }))
  const dlg = screen.getByRole('dialog', { name: '설정' })
  expect(within(dlg).queryByRole('button', { name: '로그인' })).toBeNull()
  expect(within(dlg).getByRole('radiogroup', { name: '화면 모드' })).toBeInTheDocument()
})

test('settings choose light or dark, and the choice is kept', async () => {
  useSession.setState({ available: false })
  show()
  await userEvent.click(screen.getByRole('button', { name: '설정' }))
  expect(screen.getByRole('radio', { name: '시스템 설정' })).toBeChecked()
  await userEvent.click(screen.getByRole('radio', { name: '다크' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('idea-map-theme')).toBe('dark')
  await userEvent.click(screen.getByRole('radio', { name: '라이트' }))
  expect(document.documentElement.dataset.theme).toBe('light')
  await userEvent.click(screen.getByRole('radio', { name: '시스템 설정' }))
  expect(document.documentElement.dataset.theme).toBeUndefined()
  localStorage.removeItem('idea-map-theme')
})

test('signed out: settings also lead to signing in', async () => {
  useSession.setState({ available: true, user: null })
  show()
  await userEvent.click(screen.getByRole('button', { name: '설정' }))
  await userEvent.click(within(screen.getByRole('dialog', { name: '설정' })).getByRole('button', { name: '로그인' }))
  expect(screen.getByRole('button', { name: 'Google로 계속하기' })).toBeInTheDocument()
})

test('signed in: the account button opens settings, with the screen mode and the account', async () => {
  useSession.setState({ available: true, user: me, status: 'synced' })
  show()
  expect(screen.queryByRole('button', { name: '설정' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: /me@example\.com/ }))
  const dlg = screen.getByRole('dialog', { name: '설정' })
  expect(within(dlg).getByRole('radio', { name: '다크' })).toBeInTheDocument()
  expect(within(dlg).getByText('me@example.com')).toBeInTheDocument()
  expect(within(dlg).getByRole('button', { name: '로그아웃' })).toBeInTheDocument()
})

test('signed out: 로그인 opens the four ways to sign in', async () => {
  const signIn = vi.fn(async () => {})
  useSession.setState({ available: true, user: null, signIn })
  show()
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
  for (const n of ['Google로 계속하기', 'Apple로 계속하기', '카카오로 계속하기', '네이버로 계속하기']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument()
  expect(screen.getByText(/로그인하지 않아도 이 기기에서는 계속 쓸 수 있어요/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '카카오로 계속하기' }))
  expect(signIn).toHaveBeenCalledWith('kakao')
  await userEvent.click(screen.getByRole('button', { name: '네이버로 계속하기' }))
  expect(signIn).toHaveBeenLastCalledWith('custom:naver')
})

test('a sign-in that cannot start says so', async () => {
  useSession.setState({ available: true, user: null, signIn: async () => Promise.reject(new Error('x')) })
  show()
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
  await userEvent.click(screen.getByRole('button', { name: 'Google로 계속하기' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.')
})

test.each([
  ['synced', 0, '모두 저장됨'],
  ['syncing', 3, '올리는 중…'],
  ['offline', 2, '오프라인 · 2개 대기'],
  ['error', 1, '이어지지 않음 · 1개 대기'],
] as const)('signed in and %s: the button says %s', (status, pending, label) => {
  useSession.setState({ available: true, user: me, status, pending })
  show()
  expect(screen.getByRole('button', { name: new RegExp(label) })).toBeInTheDocument()
})

test('the account dialog shows who is signed in', async () => {
  useSession.setState({ available: true, user: me, status: 'synced' })
  show()
  await userEvent.click(screen.getByRole('button', { name: /모두 저장됨/ }))
  expect(within(screen.getByRole('dialog')).getByText('me@example.com')).toBeInTheDocument()
})

test('signing out with unsynced changes warns, then can go ahead', async () => {
  const signOut = vi.fn(async (force?: boolean) => (force ? ('done' as const) : ('unsynced' as const)))
  useSession.setState({ available: true, user: me, status: 'offline', pending: 2, signOut })
  show()
  await userEvent.click(screen.getByRole('button', { name: /오프라인/ }))
  await userEvent.click(screen.getByRole('button', { name: '로그아웃' }))
  expect(screen.getByText('아직 올라가지 않은 변경이 2개 있어요. 지금 로그아웃하면 이 변경은 사라져요.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '그래도 로그아웃' }))
  expect(signOut).toHaveBeenLastCalledWith(true)
})

test('account deletion needs the word typed first', async () => {
  const deleteAccount = vi.fn(async () => false)
  useSession.setState({ available: true, user: me, status: 'synced', deleteAccount })
  show()
  await userEvent.click(screen.getByRole('button', { name: /모두 저장됨/ }))
  await userEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }))
  expect(screen.getByText('계정과 서버에 저장된 모든 노트가 지워지고 되돌릴 수 없어요.')).toBeInTheDocument()
  const go = screen.getByRole('button', { name: '탈퇴하기' })
  expect(go).toBeDisabled()
  await userEvent.type(screen.getByLabelText('확인을 위해 "탈퇴"라고 적어 주세요'), '탈퇴')
  expect(go).toBeEnabled()
  await userEvent.click(go)
  expect(deleteAccount).toHaveBeenCalled()
  expect(await screen.findByRole('alert')).toHaveTextContent('탈퇴하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')
})

test('signed in: the header shows whose account it is', () => {
  useSession.setState({ available: true, user: me, status: 'synced', pending: 0 })
  show()
  const b = screen.getByRole('button', { name: /me@example\.com/ })
  expect(b).toHaveTextContent('M')
  expect(b).toHaveTextContent('모두 저장됨')
})

test('signed in without an email (some providers give none) still shows an account', () => {
  useSession.setState({ available: true, user: { id: 'u1', email: null }, status: 'synced', pending: 0 })
  show()
  expect(screen.getByRole('button', { name: /내 계정/ })).toBeInTheDocument()
})
