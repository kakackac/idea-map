import { sampleData } from '../model/sample'
import { KEY } from '../store/persist'
import { useStore } from '../store/store'
import { SYNC_KEY } from './engine'
import type { Item } from './items'
import type { Remote, RemoteRow } from './remote'
import { type AuthClient, initSession, useSession } from './session'

function fakes() {
  let cb: (event: string, session: { user: { id: string; email?: string } } | null) => void = () => {}
  const server = { rows: new Map<string, RemoteRow>(), failing: false, n: 0, users: [] as string[] }
  const client = {
    rpcError: null as null | { message: string },
    signedOut: 0,
    oauth: [] as unknown[],
    codes: [] as string[],
    signOutArgs: [] as unknown[],
    auth: {
      onAuthStateChange: (fn: typeof cb) => {
        cb = fn
        return { data: { subscription: { unsubscribe() {} } } }
      },
      signInWithOAuth: async (a: unknown) => {
        client.oauth.push(a)
        return { data: { url: 'https://login.example/start' }, error: null }
      },
      exchangeCodeForSession: async (code: string) => {
        client.codes.push(code)
        return { error: null }
      },
      signOut: async (a?: unknown) => {
        client.signOutArgs.push(a)
        client.signedOut++
        return { error: null }
      },
    },
    rpc: async (_name: string) => ({ error: client.rpcError }),
  }
  const makeRemote = (userId: string): Remote => {
    server.users.push(userId)
    return {
      pull: async () => {
        if (server.failing) throw new Error('down')
        return [...server.rows.values()]
      },
      push: async (items: Item[]) => {
        if (server.failing) throw new Error('down')
        const out = items.map((i) => ({ ...i, updated_at: String(++server.n).padStart(6, '0') }))
        out.forEach((r) => server.rows.set(r.kind + ':' + r.id, r))
        return out
      },
      subscribe: () => () => {},
    }
  }
  return { client, server, makeRemote, emit: (e: string, s: Parameters<typeof cb>[1]) => cb(e, s) }
}

const signedIn = async (f: ReturnType<typeof fakes>) => {
  initSession(f.client as unknown as AuthClient, f.makeRemote)
  f.emit('SIGNED_IN', { user: { id: 'u1', email: 'a@example.com' } })
  await vi.waitFor(() => expect(useSession.getState().status).toBe('synced'))
}

beforeEach(() => {
  localStorage.clear()
  useStore.setState({ ...sampleData(), saveFailed: false })
})
afterEach(async () => {
  initSession(null, () => {
    throw new Error('unused')
  })
})

test('without a server configured there is no sign-in', async () => {
  initSession(null, () => {
    throw new Error('unused')
  })
  expect(useSession.getState().available).toBe(false)
  await useSession.getState().signIn('google')
  expect(useSession.getState().user).toBeNull()
})

test('signing in shows who is signed in and uploads this device notes', async () => {
  const f = fakes()
  await signedIn(f)
  expect(useSession.getState()).toMatchObject({ available: true, user: { id: 'u1', email: 'a@example.com' }, pending: 0 })
  expect(f.server.rows.get('idea:1')!.data.t).toBe('중력을 돌리는 퍼즐 게임')
})

test('the same sign-in announced twice starts only one sync', async () => {
  const f = fakes()
  await signedIn(f)
  f.emit('TOKEN_REFRESHED', { user: { id: 'u1', email: 'a@example.com' } })
  f.emit('SIGNED_IN', { user: { id: 'u1', email: 'a@example.com' } })
  await new Promise((r) => setTimeout(r, 20))
  expect(f.server.users).toEqual(['u1'])
})

test('choosing a provider starts its sign-in and returns to this page', async () => {
  const f = fakes()
  initSession(f.client as unknown as AuthClient, f.makeRemote)
  await useSession.getState().signIn('kakao')
  expect(f.client.oauth[0]).toMatchObject({ provider: 'kakao', options: { redirectTo: location.origin + location.pathname } })
})

test('notes pulled from the server are kept on the device too', async () => {
  const f = fakes()
  f.server.rows.set('idea:1', { kind: 'idea', id: '1', data: { s: 'dev', t: '서버의 제목', links: [], strokes: [] }, updated_at: '000001' })
  await signedIn(f)
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('서버의 제목')
  expect(JSON.parse(localStorage.getItem(KEY)!).ideas.find((i: { id: number }) => i.id === 1).t).toBe('서버의 제목')
})

test('signing out with changes not uploaded asks first', async () => {
  const f = fakes()
  await signedIn(f)
  f.server.failing = true
  useStore.getState().renameIdea(1, '아직 못 올림')
  expect(await useSession.getState().signOut()).toBe('unsynced')
  expect(useSession.getState().user).not.toBeNull()
  expect(f.client.signedOut).toBe(0)
  expect(await useSession.getState().signOut(true)).toBe('done')
  expect(useSession.getState().user).toBeNull()
  expect(useSession.getState().status).toBe('off')
  expect(localStorage.getItem(SYNC_KEY)).toBeNull()
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('중력을 돌리는 퍼즐 게임')
})

test('signing out when everything is uploaded just signs out', async () => {
  const f = fakes()
  await signedIn(f)
  useStore.getState().renameIdea(1, '올라간 제목')
  expect(await useSession.getState().signOut()).toBe('done')
  expect(f.server.rows.get('idea:1')!.data.t).toBe('올라간 제목')
  expect(f.client.signedOut).toBe(1)
})

test('a session that ends by itself keeps the notes on the device', async () => {
  const f = fakes()
  await signedIn(f)
  useStore.getState().renameIdea(1, '내 노트')
  f.emit('SIGNED_OUT', null)
  await vi.waitFor(() => expect(useSession.getState().user).toBeNull())
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('내 노트')
})

test('account deletion that fails changes nothing', async () => {
  const f = fakes()
  await signedIn(f)
  f.client.rpcError = { message: 'nope' }
  expect(await useSession.getState().deleteAccount()).toBe(false)
  expect(useSession.getState().user).not.toBeNull()
})

test('account deletion signs out and clears the device', async () => {
  const f = fakes()
  await signedIn(f)
  useStore.getState().renameIdea(1, '지워질 노트')
  expect(await useSession.getState().deleteAccount()).toBe(true)
  expect(useSession.getState().user).toBeNull()
  expect(localStorage.getItem(SYNC_KEY)).toBeNull()
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('중력을 돌리는 퍼즐 게임')
  expect(JSON.parse(localStorage.getItem(KEY)!).ideas.find((i: { id: number }) => i.id === 1).t).toBe('중력을 돌리는 퍼즐 게임')
})

test('signing out here leaves other devices signed in', async () => {
  const f = fakes()
  await signedIn(f)
  await useSession.getState().signOut()
  expect(f.client.signOutArgs).toEqual([{ scope: 'local' }])
})

test('edits made after the session ended are uploaded when signing in again', async () => {
  const f = fakes()
  await signedIn(f)
  f.emit('SIGNED_OUT', null)
  await vi.waitFor(() => expect(useSession.getState().user).toBeNull())
  useStore.getState().renameIdea(1, '로그인이 풀린 뒤 고침')
  f.emit('SIGNED_IN', { user: { id: 'u1', email: 'a@example.com' } })
  await vi.waitFor(() => expect(f.server.rows.get('idea:1')!.data.t).toBe('로그인이 풀린 뒤 고침'))
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('로그인이 풀린 뒤 고침')
})

test('sync stops the moment the session ends', async () => {
  const f = fakes()
  await signedIn(f)
  f.emit('SIGNED_OUT', null)
  // What a sign-out in another tab does next, before any timer of this tab has run.
  localStorage.removeItem(SYNC_KEY)
  useStore.setState({ ideas: [] })
  await new Promise((r) => setTimeout(r, 20))
  expect(localStorage.getItem(SYNC_KEY)).toBeNull()
})

test('signing out before the notes ever reached the account keeps them on the device', async () => {
  const f = fakes()
  f.server.failing = true
  initSession(f.client as unknown as AuthClient, f.makeRemote)
  f.emit('SIGNED_IN', { user: { id: 'u1', email: 'a@example.com' } })
  await vi.waitFor(() => expect(['error', 'offline']).toContain(useSession.getState().status))
  useStore.getState().renameIdea(1, '아직 계정에 없는 노트')
  expect(await useSession.getState().signOut()).toBe('done')
  expect(useSession.getState().user).toBeNull()
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.t).toBe('아직 계정에 없는 노트')
})

function fakeShell() {
  const shell = {
    redirect: 'app.ssiat.note://login',
    opened: [] as string[],
    closed: 0,
    back: (_url: string) => {},
    open: async (url: string) => void shell.opened.push(url),
    close: async () => void shell.closed++,
    onReturn: (fn: (url: string) => void) => void (shell.back = fn),
  }
  return shell
}

test('inside the store app, sign-in opens in the system browser and comes back to the app’s own address', async () => {
  const f = fakes()
  const shell = fakeShell()
  initSession(f.client as unknown as AuthClient, f.makeRemote, shell)
  await useSession.getState().signIn('google')
  expect(f.client.oauth[0]).toEqual({ provider: 'google', options: { redirectTo: 'app.ssiat.note://login', skipBrowserRedirect: true } })
  expect(shell.opened).toEqual(['https://login.example/start'])
})

test('coming back to the store app with a code finishes the sign-in and closes the browser', async () => {
  const f = fakes()
  const shell = fakeShell()
  initSession(f.client as unknown as AuthClient, f.makeRemote, shell)
  shell.back('app.ssiat.note://login?code=abc123')
  await vi.waitFor(() => expect(shell.closed).toBe(1))
  expect(f.client.codes).toEqual(['abc123'])
})

test('coming back without a code, or to another address, signs nobody in', async () => {
  const f = fakes()
  const shell = fakeShell()
  initSession(f.client as unknown as AuthClient, f.makeRemote, shell)
  shell.back('app.ssiat.note://login?error=access_denied')
  shell.back('app.ssiat.note://other?code=zzz')
  await vi.waitFor(() => expect(shell.closed).toBe(1))
  expect(f.client.codes).toEqual([])
})
