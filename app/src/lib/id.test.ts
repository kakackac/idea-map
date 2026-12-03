import { sampleData } from '../model/sample'
import { newId } from './id'

test('ids made in the same millisecond differ', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
  const seen = new Set<number>()
  for (let k = 0; k < 50; k++) seen.add(newId((id) => seen.has(id)))
  vi.restoreAllMocks()
  expect(seen.size).toBe(50)
})

test('ids are safe integers above every example id and grow with time', () => {
  const a = newId(() => false)
  expect(Number.isSafeInteger(a)).toBe(true)
  const max = Math.max(...sampleData().ideas.flatMap((i) => [i.id, ...i.blocks.map((b) => b.id)]))
  expect(a).toBeGreaterThan(max)
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 5)
  expect(newId(() => false)).toBeGreaterThan(a)
  vi.restoreAllMocks()
})

test('two devices adding at the same moment get different ids', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000)
  const r = vi.spyOn(Math, 'random')
  r.mockReturnValue(0.1)
  const a = newId(() => false)
  r.mockReturnValue(0.7)
  const b = newId(() => false)
  vi.restoreAllMocks()
  expect(a).not.toBe(b)
})
