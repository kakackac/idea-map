import { sampleData } from '../model/sample'
import { KEY } from './persist'
import { useStore } from './store'

const st = () => useStore.getState()
beforeEach(() => {
  useStore.setState({ ...sampleData(), saveFailed: false })
})
const game = () => st().ideas.find((i) => i.id === 1)!

test('a sector with ideas cannot be removed', () => {
  expect(st().removeSector('dev')).toBe(false)
  expect(st().sectors).toHaveLength(5)
})

test('an empty sector can be removed, but never the last one', () => {
  const k = st().addSector('여행', 'study')
  expect(st().sectors.at(-1)).toMatchObject({ k, name: '여행', tpl: 'study' })
  expect(st().removeSector(k)).toBe(true)
  expect(st().sectors).toHaveLength(5)
  useStore.setState({ sectors: [st().sectors[0]], ideas: [] })
  expect(st().removeSector('free')).toBe(false)
})

test('sectors can be renamed and moved', () => {
  st().updateSector('dev', { name: '게임' })
  st().moveSector('dev', -1)
  expect(st().sectors.map((s) => s.name)).toEqual(['자유', '게임', '컨텐츠', '창업', '예술'])
  st().moveSector('free', -1)
  expect(st().sectors[0].k).toBe('free')
})

test('a new idea gets the question blocks of its sector template', () => {
  const id = st().addIdea('dev', '새 게임')
  const idea = st().ideas.find((i) => i.id === id)!
  expect(idea.blocks.map((b) => b.title)).toEqual(['핵심', '타깃', '핵심 기능·재미', '구현', '참고작과 차별점', '다음 단계'])
  const all = st().ideas.flatMap((i) => i.blocks.map((b) => b.id))
  expect(new Set(all).size).toBe(all.length)
})

test('ideas can be renamed and removed', () => {
  st().renameIdea(1, '새 제목')
  expect(game().t).toBe('새 제목')
  st().removeIdea(1)
  expect(st().ideas.some((i) => i.id === 1)).toBe(false)
})

test('removing a block removes the links that mention it', () => {
  const b = game().blocks.find((x) => x.title === '타깃')!
  st().removeBlock(1, b.id)
  expect(game().blocks.some((x) => x.id === b.id)).toBe(false)
  expect(game().links).toHaveLength(2)
})

test('linking the same pair twice, in either order, removes the link', () => {
  const [a, , , , b] = game().blocks.map((x) => x.id)
  st().toggleLink(1, a, b)
  expect(game().links).toHaveLength(5)
  st().toggleLink(1, b, a)
  expect(game().links).toHaveLength(4)
  st().toggleLink(1, a, a)
  expect(game().links).toHaveLength(4)
})

test('a new table block takes its preset and a fresh id', () => {
  const id = st().addBlock(1, 'table', { x: 10, y: 20 }, { title: '예산', sum: true, cells: [['항목', '금액'], ['', '']] })
  const b = game().blocks.find((x) => x.id === id)!
  expect(b).toMatchObject({ type: 'table', title: '예산', sum: true, x: 10, y: 20, w: 320 })
  expect(game().blocks.filter((x) => x.id === id)).toHaveLength(1)
  expect(st().addBlock(1, 'text', { x: 0, y: 0 })).not.toBe(id)
})

test('placeBlocks lays out blocks that have no position and records heights', () => {
  const n = game().blocks.length
  st().placeBlocks(1, Array(n).fill(50))
  expect(game().blocks.every((b) => b.x != null && b.y != null && b.h === 50)).toBe(true)
  st().updateBlock(1, game().blocks[0].id, { x: 500, y: 600 })
  st().placeBlocks(1, Array(n).fill(60))
  expect(game().blocks[0]).toMatchObject({ x: 500, y: 600, h: 60 })
})

test('every change is written to storage', () => {
  st().renameIdea(1, '저장됨')
  expect(JSON.parse(localStorage.getItem(KEY)!).ideas[0].t).toBe('저장됨')
  expect(st().saveFailed).toBe(false)
})

test('when storage is full the change stays in memory and saveFailed is set', () => {
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  st().renameIdea(1, '메모리에만')
  spy.mockRestore()
  expect(game().t).toBe('메모리에만')
  expect(st().saveFailed).toBe(true)
  st().renameIdea(1, '다시 저장')
  expect(st().saveFailed).toBe(false)
})

test('strokes are replaced as a whole', () => {
  st().setStrokes(1, [{ p: [[0, 0], [5, 5]], c: 'red', s: 2 }])
  expect(game().strokes).toHaveLength(1)
})

test('a change made in another tab is picked up instead of being overwritten', () => {
  const d = sampleData()
  d.ideas[0].t = '다른 탭에서 고침'
  localStorage.setItem(KEY, JSON.stringify(d))
  window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: JSON.stringify(d) }))
  expect(game().t).toBe('다른 탭에서 고침')
  window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: '{bad' }))
  expect(game().t).toBe('다른 탭에서 고침')
})

test('new ideas and blocks get ids that will not collide with another device', () => {
  const idea = st().addIdea('dev', 'x')
  const block = st().addBlock(1, 'text', { x: 0, y: 0 })
  expect(idea).toBeGreaterThan(1e12)
  expect(block).toBeGreaterThan(1e12)
  expect(st().ideas.find((i) => i.id === idea)!.blocks.every((b) => b.id > 1e12)).toBe(true)
})

test('a removed block can be put back, with its place and its arrows', () => {
  useStore.setState({ ...sampleData(), removed: null })
  const before = structuredClone(useStore.getState().ideas.find((i) => i.id === 1)!)
  useStore.getState().removeBlock(1, 101)
  expect(useStore.getState().ideas.find((i) => i.id === 1)!.blocks.some((b) => b.id === 101)).toBe(false)
  expect(useStore.getState().removed).toMatchObject({ ideaId: 1, block: { id: 101 } })
  useStore.getState().restoreBlock()
  const after = useStore.getState().ideas.find((i) => i.id === 1)!
  expect(after.blocks.map((b) => b.id)).toEqual(before.blocks.map((b) => b.id))
  expect(after.links).toEqual(expect.arrayContaining(before.links))
  expect(after.links).toHaveLength(before.links.length)
  expect(useStore.getState().removed).toBeNull()
})

test('putting back does nothing when the note itself is gone', () => {
  useStore.setState({ ...sampleData(), removed: null })
  useStore.getState().removeBlock(1, 101)
  useStore.getState().removeIdea(1)
  useStore.getState().restoreBlock()
  expect(useStore.getState().ideas.some((i) => i.id === 1)).toBe(false)
  expect(useStore.getState().removed).toBeNull()
})

test('a checklist line can be ticked and unticked', () => {
  st().updateBlock(1, 101, { list: 'check', lines: ['a', 'b', 'c'] })
  st().toggleCheck(1, 101, 2)
  expect(game().blocks.find((b) => b.id === 101)!.checks).toEqual([false, false, true])
  st().toggleCheck(1, 101, 2)
  st().toggleCheck(1, 101, 0)
  expect(game().blocks.find((b) => b.id === 101)!.checks).toEqual([true, false, false])
  st().toggleCheck(1, 101, 9)
  expect(game().blocks.find((b) => b.id === 101)!.checks).toEqual([true, false, false])
})
