import { create } from 'zustand'
import { sampleData } from '../model/sample'
import type { Data } from '../model/types'
import { save } from '../store/persist'
import { useStore } from '../store/store'
import { type Engine, SYNC_KEY, createEngine } from './engine'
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
    signInWithOAuth(a: { provider: string; options?: { redirectTo?: string } }): Promise<{ error: unknown }>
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
let makeRemote: (userId: string) => Remote = () => {
  throw new Error('no server')
}
let engine: Engine | null = null
let unsubscribe: (() => void) | null = null

const setNotes = (d: Data) => {
  useStore.setState({ sectors: d.sectors, ideas: d.ideas })
  useStore.setState({ saveFailed: !save(d) })
}

/** Sign-out and account deletion leave the device as a fresh install: the example notes and no sync bookkeeping. */
const resetDevice = () => {
  engine?.stop()
  engine = null
  localStorage.removeItem(SYNC_KEY)
  setNotes(sampleData())
  useSession.setState({ user: null, status: 'off', pending: 0 })
}

const startFor = (u: AuthUser) => {
  if (useSession.getState().user?.id === u.id && engine) return
  engine?.stop()
  const mine = createEngine({
    remote: makeRemote(u.id),
    userId: u.id,
    getData: () => ({ sectors: useStore.getState().sectors, ideas: useStore.getState().ideas }),
    setData: setNotes,
    subscribe: (fn) => useStore.subscribe(fn),
    storage: localStorage,
    onStatus: (status) => engine === mine && useSession.setState({ status, pending: mine.pending() }),
  })
  engine = mine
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
    // Come back to this same page; the address must also be listed in the Supabase project's redirect URLs.
    const { error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })
    if (error) throw error
  },

  async signOut(force) {
    if (!client) return 'done'
    const clean = engine ? await engine.flush().catch(() => false) : true
    if (!clean && !force) {
      useSession.setState({ pending: engine?.pending() ?? 0 })
      return 'unsynced'
    }
    engine?.stop()
    engine = null
    await client.auth.signOut().catch(() => {})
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
    engine?.stop()
    engine = null
    // The account is gone on the server; this only forgets the session kept on this device.
    await client.auth.signOut({ scope: 'local' }).catch(() => {})
    resetDevice()
    return true
  },
}))

/** Connects the session to a server (or to none). Called once at start-up; tests call it with fakes. */
export function initSession(c: AuthClient | null, remoteFor: (userId: string) => Remote): void {
  unsubscribe?.()
  unsubscribe = null
  engine?.stop()
  engine = null
  client = c
  makeRemote = remoteFor
  useSession.setState({ available: !!c, user: null, status: 'off', pending: 0 })
  if (!c) return
  const { data } = c.auth.onAuthStateChange((_event, session) => {
    // Supabase asks that its own methods are not called from inside this callback, so the work is deferred.
    setTimeout(() => {
      if (client !== c) return
      if (session?.user) startFor(session.user)
      else if (useSession.getState().user) {
        // Signed out elsewhere or the session expired: stop syncing, keep the notes and the queue on the device.
        engine?.stop()
        engine = null
        useSession.setState({ user: null, status: 'off', pending: 0 })
      }
    }, 0)
  })
  unsubscribe = () => data.subscription.unsubscribe()
}
