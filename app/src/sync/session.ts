import { create } from 'zustand'
import type { Shell } from '../lib/native'
import { sampleData } from '../model/sample'
import type { Data } from '../model/types'
import { save } from '../store/persist'
import { otherTab, useStore } from '../store/store'
import { type Engine, SYNC_KEY, createEngine, trackOffline } from './engine'
import type { Remote, SyncStatus } from './remote'

export type Provider = 'google' | 'apple' | 'kakao' | 'custom:naver'

interface AuthUser {
  id: string
  email?: string | null
}

/** The part of the Supabase client the session uses. */
export interface AuthClient {
  auth: {
    onAuthStateChange(cb: (event: string, session: { user: AuthUser } | null) => void): { data: { subscription: { unsubscribe(): void } } }
    signInWithOAuth(a: { provider: string; options?: { redirectTo?: string; skipBrowserRedirect?: boolean } }): Promise<{ data?: { url?: string | null } | null; error: unknown }>
    exchangeCodeForSession(code: string): Promise<{ error: unknown }>
    signOut(a?: { scope?: 'local' | 'global' | 'others' }): Promise<{ error: unknown }>
  }
  rpc(name: string): PromiseLike<{ error: unknown }>
}

interface SessionState {
  /** False when the app was built without a server: sign-in is not offered at all. */
  available: boolean
  user: { id: string; email: string | null } | null
  status: SyncStatus
  /** Changes on this device not yet stored by the server. */
  pending: number
  signIn(provider: Provider): Promise<void>
  /** 'unsynced' means changes are still waiting and nothing was done; pass force to sign out anyway and lose them. */
  signOut(force?: boolean): Promise<'done' | 'unsynced'>
  deleteAccount(): Promise<boolean>
}

let client: AuthClient | null = null
let shell: Shell | null = null
let makeRemote: (userId: string) => Remote = () => {
  throw new Error('no server')
}
let engine: Engine | null = null
let unsubscribe: (() => void) | null = null
let untrack: (() => void) | null = null

const getData = (): Data => ({ sectors: useStore.getState().sectors, ideas: useStore.getState().ideas })
const subscribe = (fn: (external?: boolean) => void) => useStore.subscribe(() => fn(otherTab.applying))

/** Sync is running for someone, or it is not: then edits are only noted down for the next sign-in. */
const setEngine = (e: Engine | null) => {
  engine?.stop()
  engine = e
  untrack?.()
  untrack = !e && client ? trackOffline({ getData, subscribe, storage: localStorage }) : null
}

const setNotes = (d: Data) => {
  useStore.setState({ sectors: d.sectors, ideas: d.ideas, hist: null })
  useStore.setState({ saveFailed: !save(d) })
}

/** Sign-out and account deletion leave the device as a fresh install: the example notes and no sync bookkeeping. */
const resetDevice = () => {
  setEngine(null)
  localStorage.removeItem(SYNC_KEY)
  setNotes(sampleData())
  useSession.setState({ user: null, status: 'off', pending: 0 })
}

const startFor = (u: AuthUser) => {
  if (useSession.getState().user?.id === u.id && engine) return
  const mine = createEngine({
    remote: makeRemote(u.id),
    userId: u.id,
    getData,
    setData: setNotes,
    subscribe,
    storage: localStorage,
    onStatus: (status) => engine === mine && useSession.setState({ status, pending: mine.pending() }),
  })
  setEngine(mine)
  useSession.setState({ user: { id: u.id, email: u.email ?? null }, status: 'syncing', pending: mine.pending() })
  void mine.start()
}

export const useSession = create<SessionState>()(() => ({
  available: false,
  user: null,
  status: 'off',
  pending: 0,

  async signIn(provider) {
    if (!client) return
    if (shell) {
      // Inside the store app the provider's page opens in the system browser and returns to the app's own address.
      const { data, error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo: shell.redirect, skipBrowserRedirect: true } })
      if (error) throw error
      if (data?.url) await shell.open(data.url)
      return
    }
    // Come back to this same page; the address must also be listed in the Supabase project's redirect URLs.
    const { error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })
    if (error) throw error
  },

  async signOut(force) {
    if (!client) return 'done'
    const clean = engine ? await engine.flush().catch(() => false) : true
    // Signing out here must not sign the person out of their other devices.
    const leave = () => client!.auth.signOut({ scope: 'local' }).catch(() => {})
    if (engine && !engine.linked()) {
      // Nothing on this device ever reached the account, so there is no copy to come back to: the notes stay here.
      setEngine(null)
      await leave()
      useSession.setState({ user: null, status: 'off', pending: 0 })
      return 'done'
    }
    if (!clean && !force) {
      useSession.setState({ pending: engine?.pending() ?? 0 })
      return 'unsynced'
    }
    setEngine(null)
    await leave()
    resetDevice()
    return 'done'
  },

  async deleteAccount() {
    if (!client || !useSession.getState().user) return false
    try {
      const { error } = await client.rpc('delete_account')
      if (error) return false
    } catch {
      return false
    }
    setEngine(null)
    // The account is gone on the server; this only forgets the session kept on this device.
    await client.auth.signOut({ scope: 'local' }).catch(() => {})
    resetDevice()
    return true
  },
}))

/** Connects the session to a server (or to none). Called once at start-up; tests call it with fakes. */
export function initSession(c: AuthClient | null, remoteFor: (userId: string) => Remote, nativeShell: Shell | null = null): void {
  unsubscribe?.()
  unsubscribe = null
  client = c
  shell = c ? nativeShell : null
  setEngine(null)
  makeRemote = remoteFor
  useSession.setState({ available: !!c, user: null, status: 'off', pending: 0 })
  if (!c) return
  const { data } = c.auth.onAuthStateChange((_event, session) => {
    // Signed out elsewhere or the session expired: stop syncing at once, before anything another tab does to the
    // notes can be mistaken for edits. The notes and the queue stay on the device.
    if (!session?.user) setEngine(null)
    // Supabase asks that its own methods are not called from inside this callback, so starting is deferred.
    setTimeout(() => {
      if (client !== c) return
      if (session?.user) startFor(session.user)
      else if (useSession.getState().user) useSession.setState({ user: null, status: 'off', pending: 0 })
    }, 0)
  })
  unsubscribe = () => data.subscription.unsubscribe()
  nativeShell?.onReturn((url) => {
    if (client !== c || !url.startsWith(nativeShell.redirect)) return
    const code = new URL(url).searchParams.get('code')
    void (code ? c.auth.exchangeCodeForSession(code).catch(() => {}) : Promise.resolve()).then(() => nativeShell.close())
  })
}
