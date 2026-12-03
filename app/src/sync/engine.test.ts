import { sampleData } from '../model/sample'
import type { Data } from '../model/types'
import { createEngine } from './engine'
import { type Item, keyOf } from './items'
import type { Remote, RemoteRow, SyncStatus } from './remote'

/** One account on a pretend server. */
class FakeAccount {
  rows = new Map<string, RemoteRow>()
  clock = 0
  failing = false
  attempts = 0
  pushes: Item[][] = []
  private subs = new Set<(r: RemoteRow) => void>()
  remote(): Remote {
    return {
      pull: async (since) => {
        this.attempts++
        if (this.failing) throw new Error('down')
        return [...this.rows.values()].filter((r) => since === null || r.updated_at >= since).sort((a, b) => a.updated_at.localeCompare(b.updated_at))
      },
      push: async (items) => {
        this.attempts++
        if (this.failing) throw new Error('down')
        this.pushes.push(items)
        const out = items.map((i) => ({ ...structuredClone(i), deleted: !!i.deleted, updated_at: String(++this.clock).padStart(8, '0') }))
        for (const r of out) this.rows.set(keyOf(r), r)
        for (const r of out) for (const s of [...this.subs]) s(r)
        return out
      },
      subscribe: (fn) => {
        this.subs.add(fn)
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
  const subs = new Set<() => void>()
  const statuses: SyncStatus[] = []
  const dev = {
    storage,
    statuses,
    get data() { return data },
    set(fn: (d: Data) => Data) {
      data = fn(data)
      subs.forEach((s) => s())
    },
    idea: (id: number) => data.ideas.find((i) => i.id === id),
    block: (idea: number, id: number) => data.ideas.find((i) => i.id === idea)?.blocks.find((b) => b.id === id),
    engine: createEngine({
      remote: account.remote(),
      userId,
      getData: () => data,
      setData: (d) => {
        data = d
        subs.forEach((s) => s())
      },
      subscribe: (fn) => {
        subs.add(fn)
        return () => subs.delete(fn)
      },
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
