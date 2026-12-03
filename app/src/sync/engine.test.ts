import { sampleData } from '../model/sample'
import type { Data } from '../model/types'
import { SYNC_KEY, createEngine, trackOffline } from './engine'
import { type Item, keyOf } from './items'
import { Rejected, type Remote, type RemoteRow, type SyncStatus } from './remote'

/** One account on a pretend server. */
class FakeAccount {
  rows = new Map<string, RemoteRow>()
  clock = 0
  failing = false
  attempts = 0
  pushes: Item[][] = []
  /** While set, a pull waits for it before answering. */
  gate: Promise<void> | null = null
  /** While true, other devices are not told about stored rows (a dropped live connection). */
  mute = false
  /** Items the server will never accept. */
  refuse: (i: Item) => boolean = () => false
  connects: (() => void)[] = []
  private subs = new Set<(r: RemoteRow) => void>()
  remote(): Remote {
    return {
      pull: async (since) => {
        this.attempts++
        if (this.failing) throw new Error('down')
        if (this.gate) await this.gate
        return [...this.rows.values()].filter((r) => since === null || r.updated_at >= since).sort((a, b) => a.updated_at.localeCompare(b.updated_at))
      },
      push: async (items) => {
        this.attempts++
        if (this.failing) throw new Error('down')
        if (items.some(this.refuse)) throw new Rejected('refused')
        this.pushes.push(items)
        const out = items.map((i) => ({ ...structuredClone(i), deleted: !!i.deleted, updated_at: String(++this.clock).padStart(8, '0') }))
        for (const r of out) this.rows.set(keyOf(r), r)
        if (!this.mute) for (const r of out) for (const s of [...this.subs]) s(r)
        return out
      },
      subscribe: (fn, onConnect) => {
        this.subs.add(fn)
        if (onConnect) this.connects.push(onConnect)
        return () => this.subs.delete(fn)
      },
    }
  }
}

class MemStorage implements Storage {
  private m = new Map<string, string>()
  get length() { return this.m.size }
  clear() { this.m.clear() }
  getItem(k: string) { return this.m.get(k) ?? null }
  key(n: number) { return [...this.m.keys()][n] ?? null }
  removeItem(k: string) { this.m.delete(k) }
  setItem(k: string, v: string) { this.m.set(k, v) }
}

function device(account: FakeAccount, userId = 'u1', start: Data = sampleData(), storage: Storage = new MemStorage()) {
  let data = start
  const subs = new Set<(external?: boolean) => void>()
  const statuses: SyncStatus[] = []
  let sets = 0
  const subscribe = (fn: (external?: boolean) => void) => {
    subs.add(fn)
    return () => void subs.delete(fn)
  }
  const dev = {
    storage,
    statuses,
    get sets() { return sets },
    get data() { return data },
    set(fn: (d: Data) => Data) {
      data = fn(data)
      subs.forEach((s) => s())
    },
    /** The notes were replaced by what another tab saved. */
    external(fn: (d: Data) => Data) {
      data = fn(data)
      subs.forEach((s) => s(true))
    },
    subscribe,
    idea: (id: number) => data.ideas.find((i) => i.id === id),
    block: (idea: number, id: number) => data.ideas.find((i) => i.id === idea)?.blocks.find((b) => b.id === id),
    engine: createEngine({
      remote: account.remote(),
      userId,
      getData: () => data,
      setData: (d) => {
        data = d
        sets++
        subs.forEach((s) => s())
      },
      subscribe,
      storage,
      onStatus: (s) => statuses.push(s),
      debounceMs: 10,
    }),
  }
  return dev
}
type Dev = ReturnType<typeof device>
const rename = (d: Dev, id: number, t: string) => d.set((x) => ({ ...x, ideas: x.ideas.map((i) => (i.id === id ? { ...i, t } : i)) }))
const setLines = (d: Dev, idea: number, block: number, lines: string[]) =>
  d.set((x) => ({ ...x, ideas: x.ideas.map((i) => (i.id === idea ? { ...i, blocks: i.blocks.map((b) => (b.id === block ? { ...b, lines } : b)) } : i)) }))
const addBlock = (d: Dev, idea: number, id: number, title: string) =>
  d.set((x) => ({ ...x, ideas: x.ideas.map((i) => (i.id === idea ? { ...i, blocks: [...i.blocks, { id, type: 'text' as const, title, lines: [], c: 'y' as const, x: 0, y: 0, w: 246 }] } : i)) }))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('the first device uploads its notes; a second device signing in gets them', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  rename(a, 1, '내 게임')
  await a.engine.start()
  expect(await a.engine.flush()).toBe(true)
  expect(acc.rows.get('idea:1')!.data.t).toBe('내 게임')
  const b = device(acc)
  await b.engine.start()
  expect(b.idea(1)!.t).toBe('내 게임')
  expect(a.statuses.at(-1)).toBe('synced')
})

test('a change on one device reaches the other', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  const b = device(acc)
  await a.engine.start()
  await a.engine.flush()
  await b.engine.start()
  rename(a, 1, '고친 제목')
  await vi.advanceTimersByTimeAsync(50)
  expect(b.idea(1)!.t).toBe('고친 제목')
  expect(b.engine.pending()).toBe(0)
})

test('blocks added on two devices while offline both survive', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  const b = device(acc)
  await a.engine.start()
  await a.engine.flush()
  await b.engine.start()
  acc.failing = true
  addBlock(a, 1, 9001, 'A가 추가')
  addBlock(b, 1, 9002, 'B가 추가')
  await vi.advanceTimersByTimeAsync(50)
  expect(a.engine.pending()).toBe(1)
  acc.failing = false
  expect(await a.engine.flush()).toBe(true)
  expect(await b.engine.flush()).toBe(true)
  await vi.advanceTimersByTimeAsync(50)
  for (const d of [a, b]) expect(d.idea(1)!.blocks.map((x) => x.title)).toEqual(expect.arrayContaining(['A가 추가', 'B가 추가']))
})

test('the same block edited on two devices ends as the later upload', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  const b = device(acc)
  await a.engine.start()
  await a.engine.flush()
  await b.engine.start()
  acc.failing = true
  setLines(a, 1, 101, ['A의 글'])
  setLines(b, 1, 101, ['B의 글'])
  await vi.advanceTimersByTimeAsync(50)
  acc.failing = false
  await a.engine.flush()
  await b.engine.flush()
  await vi.advanceTimersByTimeAsync(50)
  expect(a.block(1, 101)!.lines).toEqual(['B의 글'])
  expect(b.block(1, 101)!.lines).toEqual(['B의 글'])
})

test('a change still waiting to upload is not overwritten by what arrives', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  const b = device(acc)
  await a.engine.start()
  await a.engine.flush()
  await b.engine.start()
  setLines(b, 1, 101, ['B가 방금 고침'])
  setLines(a, 1, 101, ['A가 먼저 올림'])
  await a.engine.flush()
  expect(b.block(1, 101)!.lines).toEqual(['B가 방금 고침'])
  await b.engine.flush()
  await vi.advanceTimersByTimeAsync(50)
  expect(a.block(1, 101)!.lines).toEqual(['B가 방금 고침'])
})

test('a failed upload stays queued across a reload and goes up later', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  acc.failing = true
  rename(a, 1, '오프라인에서 고침')
  await vi.advanceTimersByTimeAsync(50)
  expect(a.engine.pending()).toBe(1)
  expect(['error', 'offline']).toContain(a.statuses.at(-1))
  a.engine.stop()
  const again = device(acc, 'u1', a.data, a.storage)
  await again.engine.start().catch(() => {})
  expect(again.engine.pending()).toBe(1)
  acc.failing = false
  await vi.advanceTimersByTimeAsync(31_000)
  expect(again.engine.pending()).toBe(0)
  expect(acc.rows.get('idea:1')!.data.t).toBe('오프라인에서 고침')
})

test('a failing server is not hammered', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  acc.failing = true
  const before = acc.attempts
  rename(a, 1, 'x')
  await vi.advanceTimersByTimeAsync(20_000)
  expect(acc.attempts - before).toBeLessThan(4)
  expect(a.engine.pending()).toBe(1)
})

test('another person signing in on the device never uploads the first person notes', async () => {
  const one = new FakeAccount()
  const two = new FakeAccount()
  const a = device(one, 'u1')
  rename(a, 1, '첫 사람의 비밀')
  await a.engine.start()
  await a.engine.flush()
  a.engine.stop()
  const other = device(two, 'u2', sampleData(), new MemStorage())
  rename(other, 2, '둘째 사람의 노트')
  await other.engine.start()
  await other.engine.flush()
  other.engine.stop()
  const b = device(two, 'u2', a.data, a.storage)
  await b.engine.start()
  await b.engine.flush()
  expect(b.idea(1)?.t).not.toBe('첫 사람의 비밀')
  expect(b.idea(2)!.t).toBe('둘째 사람의 노트')
  expect(JSON.stringify([...two.rows.values()])).not.toContain('첫 사람의 비밀')
})

test('deleting an idea removes it and its blocks on the other device', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  const b = device(acc)
  await a.engine.start()
  await a.engine.flush()
  await b.engine.start()
  a.set((x) => ({ ...x, ideas: x.ideas.filter((i) => i.id !== 1) }))
  await a.engine.flush()
  expect(b.idea(1)).toBeUndefined()
  expect(acc.rows.get('idea:1')!.deleted).toBe(true)
  expect(acc.rows.get('block:1:101')!.deleted).toBe(true)
  const c = device(acc)
  await c.engine.start()
  expect(c.idea(1)).toBeUndefined()
  expect(acc.rows.get('idea:1')!.deleted).toBe(true)
})

test('a malformed row from the server is ignored', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  acc.rows.set('block:1:777', { kind: 'block', id: '1:777', data: null as never, updated_at: '99999999' })
  acc.rows.set('weird', { kind: 'gadget' as never, id: 'z', data: {}, updated_at: '99999998' })
  const c = device(acc)
  await c.engine.start()
  expect(c.idea(1)!.blocks.some((b) => b.id === 777)).toBe(false)
  expect(c.idea(1)!.t).toBe('중력을 돌리는 퍼즐 게임')
  expect(c.engine.pending()).toBe(0)
  expect(c.statuses.at(-1)).toBe('synced')
})

test('measured heights stay on the device and are never uploaded', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  const n = acc.pushes.length
  a.set((x) => ({ ...x, ideas: x.ideas.map((i) => ({ ...i, blocks: i.blocks.map((b) => ({ ...b, h: 123 })) })) }))
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.pushes.length).toBe(n)
  const b = device(acc)
  await b.engine.start()
  rename(b, 2, '다른 기기에서')
  await b.engine.flush()
  expect(a.block(1, 101)!.h).toBe(123)
})

test('nothing runs after stop', async () => {
  const acc = new FakeAccount()
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  const n = acc.pushes.length
  a.engine.stop()
  rename(a, 1, '멈춘 뒤')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(acc.pushes.length).toBe(n)
})

const linkedDevice = async (acc: FakeAccount) => {
  const a = device(acc)
  await a.engine.start()
  await a.engine.flush()
  return a
}
const live = (acc: FakeAccount) => [...acc.rows.values()].filter((r) => !r.deleted).length

test('notes another tab saved are not queued as this tab changes', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const n = acc.pushes.length
  a.external((x) => ({ ...x, ideas: x.ideas.map((i) => (i.id === 1 ? { ...i, t: '다른 탭에서 고침' } : i)) }))
  await vi.advanceTimersByTimeAsync(50)
  expect(a.engine.pending()).toBe(0)
  expect(acc.pushes.length).toBe(n)
  rename(a, 2, '이 탭에서 고침')
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.pushes.at(-1)!.map(keyOf)).toEqual(['idea:2'])
})

test('another tab signing out does not delete the account notes from this tab', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const before = live(acc)
  // The other tab forgets the sign-in, then replaces the notes with the examples.
  a.storage.removeItem(SYNC_KEY)
  a.external(() => ({ sectors: sampleData().sectors, ideas: [] }))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(live(acc)).toBe(before)
  expect(a.storage.getItem(SYNC_KEY)).toBeNull()
  expect(a.engine.pending()).toBe(0)
})

test('changes another tab left waiting are uploaded by this tab', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const meta = JSON.parse(a.storage.getItem(SYNC_KEY)!)
  a.storage.setItem(SYNC_KEY, JSON.stringify({ ...meta, dirty: ['idea:1'] }))
  a.external((x) => ({ ...x, ideas: x.ideas.map((i) => (i.id === 1 ? { ...i, t: '다른 탭이 못 올림' } : i)) }))
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.rows.get('idea:1')!.data.t).toBe('다른 탭이 못 올림')
})

test('edits made while signed out of a linked device are uploaded at the next sign-in', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  a.engine.stop()
  const stopTracking = trackOffline({ getData: () => a.data, subscribe: a.subscribe, storage: a.storage })
  rename(a, 1, '로그인이 풀린 동안 고침')
  stopTracking()
  const again = device(acc, 'u1', a.data, a.storage)
  await again.engine.start()
  await again.engine.flush()
  expect(acc.rows.get('idea:1')!.data.t).toBe('로그인이 풀린 동안 고침')
  expect(again.idea(1)!.t).toBe('로그인이 풀린 동안 고침')
})

test('a device nobody signed in on keeps no record of edits', () => {
  const a = device(new FakeAccount())
  trackOffline({ getData: () => a.data, subscribe: a.subscribe, storage: a.storage })
  rename(a, 1, 'x')
  expect(a.storage.getItem(SYNC_KEY)).toBeNull()
})

test('an answer from the server that arrives after stop is not applied', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const meta = a.storage.getItem(SYNC_KEY)
  let open = () => {}
  acc.gate = new Promise((r) => (open = r))
  acc.rows.set('idea:1', { ...acc.rows.get('idea:1')!, data: { ...acc.rows.get('idea:1')!.data, t: '늦게 온 제목' }, updated_at: '99999999' })
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(1)
  a.engine.stop()
  open()
  await vi.advanceTimersByTimeAsync(50)
  expect(a.idea(1)!.t).not.toBe('늦게 온 제목')
  expect(a.storage.getItem(SYNC_KEY)).toBe(meta)
})

test('a row that differs only in the order of its fields changes nothing', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const row = acc.rows.get('idea:1')!
  const reordered = Object.fromEntries(Object.entries(row.data).reverse())
  acc.rows.set('idea:1', { ...row, data: reordered, updated_at: '99999999' })
  const sets = a.sets
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(50)
  expect(a.sets).toBe(sets)
})

test('one item the server refuses does not hold back the others', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  acc.refuse = (i) => keyOf(i) === 'idea:1'
  rename(a, 1, '거절될 제목')
  rename(a, 2, '올라갈 제목')
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.rows.get('idea:2')!.data.t).toBe('올라갈 제목')
  expect(a.engine.pending()).toBe(1)
  expect(a.statuses.at(-1)).toBe('error')
  const before = acc.attempts
  await vi.advanceTimersByTimeAsync(20 * 60_000)
  expect(acc.pushes.flat().filter((i) => keyOf(i) === 'idea:1' && i.data.t === '거절될 제목')).toEqual([])
  expect(acc.attempts - before).toBeLessThan(30)
})

test('an upload waits for a download that is under way', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  let open = () => {}
  acc.gate = new Promise((r) => (open = r))
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(1)
  const n = acc.pushes.length
  rename(a, 1, '내려받는 중에 고침')
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.pushes.length).toBe(n)
  acc.gate = null
  open()
  await vi.advanceTimersByTimeAsync(50)
  expect(acc.rows.get('idea:1')!.data.t).toBe('내려받는 중에 고침')
  expect(a.idea(1)!.t).toBe('내려받는 중에 고침')
})

test('a change missed by the live connection arrives within a few minutes', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const b = device(acc)
  await b.engine.start()
  acc.mute = true
  rename(b, 1, '실시간으로 못 받은 제목')
  await b.engine.flush()
  expect(a.idea(1)!.t).not.toBe('실시간으로 못 받은 제목')
  await vi.advanceTimersByTimeAsync(5 * 60_000 + 100)
  expect(a.idea(1)!.t).toBe('실시간으로 못 받은 제목')
})

test('a live connection that comes back catches up at once', async () => {
  const acc = new FakeAccount()
  const a = await linkedDevice(acc)
  const b = device(acc)
  await b.engine.start()
  acc.mute = true
  rename(b, 1, '끊긴 동안 바뀐 제목')
  await b.engine.flush()
  acc.connects[0]()
  await vi.advanceTimersByTimeAsync(50)
  expect(a.idea(1)!.t).toBe('끊긴 동안 바뀐 제목')
})
