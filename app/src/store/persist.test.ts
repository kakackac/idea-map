import { sampleData } from '../model/sample'
import { KEY, isData, load, save } from './persist'

test('nothing stored starts with the sample', () => {
  const r = load()
  expect(r.recovered).toBe(true)
  expect(r.data.sectors).toHaveLength(5)
})

test.each(['{bad', '{"sectors":[],"ideas":[]}', 'null', '{"sectors":[{"k":"a"}],"ideas":[]}', '{"sectors":[{"k":"a","name":"A"}],"ideas":[{"id":"x"}]}'])(
  'unusable stored data %s starts with the sample',
  (raw) => {
    localStorage.setItem(KEY, raw)
    const r = load()
    expect(r.recovered).toBe(true)
    expect(r.data.sectors).toHaveLength(5)
  },
)

test('valid stored data is used as is', () => {
  const d = sampleData()
  d.sectors[0].name = '내 섹터'
  localStorage.setItem(KEY, JSON.stringify(d))
  const r = load()
  expect(r.recovered).toBe(false)
  expect(r.data.sectors[0].name).toBe('내 섹터')
})

test('ideas missing links or strokes are repaired on load', () => {
  localStorage.setItem(KEY, JSON.stringify({ sectors: [{ k: 'a', name: 'A' }], ideas: [{ id: 1, s: 'a', t: 't', blocks: [{ id: 5, type: 'text', title: 'x' }] }] }))
  const r = load()
  expect(r.recovered).toBe(false)
  expect(r.data.ideas[0].links).toEqual([])
  expect(r.data.ideas[0].strokes).toEqual([])
  expect(r.data.ideas[0].blocks[0].lines).toEqual([])
  expect(r.data.ideas[0].blocks[0].w).toBe(246)
  expect(r.data.sectors[0].tpl).toBe('plan')
})

test('isData rejects other shapes', () => {
  expect(isData(undefined)).toBe(false)
  expect(isData({ sectors: 'x', ideas: [] })).toBe(false)
  expect(isData(sampleData())).toBe(true)
})

test('save reports failure when storage refuses', () => {
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  expect(save(sampleData())).toBe(false)
  spy.mockRestore()
  expect(save(sampleData())).toBe(true)
})
