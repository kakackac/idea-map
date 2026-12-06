import { sampleData } from '../model/sample'
import { BACKUP_KEY, KEY, isData, load, repairData, save } from './persist'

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

test('odd values inside stored notes are repaired or dropped, not kept to crash the screen', () => {
  const raw = {
    sectors: [{ k: 'a', name: 'A' }],
    ideas: [{
      id: 1, s: 'a', t: 't',
      blocks: [
        { id: 1, type: 'hologram', title: 'x' },
        { id: 2, type: 'table', title: 't', cells: 'abc' },
        { id: 3, type: 'table', title: 't', cells: [['a', 5], null, 'zz'] },
        { id: 4, type: 'chart', title: 'c', rows: [null, ['A', 3], 'zz'], kind: 'donut', ff: 'comic', c: 'zz' },
        { id: 5, type: 'chart', title: 'c', rows: 'zz' },
      ],
      links: [null, { a: 2, b: 3 }, { a: 2, b: 99 }, { a: 'x' }],
      strokes: [{ p: [[1, 2], 'bad', [3, 'x'], [5, 6, 0.5]], c: 'pink', s: 'wide' }, { p: [] }, null],
    }],
  }
  localStorage.setItem(KEY, JSON.stringify(raw))
  const { data, recovered } = load()
  expect(recovered).toBe(false)
  const i = data.ideas[0]
  expect(i.blocks.map((b) => b.id)).toEqual([2, 3, 4, 5])
  expect(i.blocks[0].cells).toEqual([['']])
  expect(i.blocks[1].cells).toEqual([['a', '5']])
  expect(i.blocks[2]).toMatchObject({ rows: [['A', '3']], kind: 'bar', c: 'y' })
  expect(i.blocks[2].ff).toBeUndefined()
  expect(i.blocks[3].rows).toEqual([['', '']])
  expect(i.links).toEqual([{ a: 2, b: 3 }])
  expect(i.strokes).toEqual([{ p: [[1, 2], [5, 6, 0.5]], c: 'ink', s: 2.6 }])
})

test('stored notes that cannot be used are set aside before the sample replaces them', () => {
  localStorage.setItem(KEY, '{"sectors":[],"ideas":[{"id":1}]}')
  const r = load()
  expect(r.recovered).toBe(true)
  expect(r.setAside).toBe(true)
  expect(localStorage.getItem(BACKUP_KEY)).toBe('{"sectors":[],"ideas":[{"id":1}]}')
})

test('a first visit sets nothing aside', () => {
  expect(load().setAside).toBe(false)
  expect(localStorage.getItem(BACKUP_KEY)).toBeNull()
})

test('pen kinds, shapes and custom colours survive a reload; nonsense falls back to a plain pen', () => {
  const d = sampleData()
  d.ideas[0].strokes = [
    { p: [[0, 0], [5, 5]], c: '#facc15', s: 16, t: 'hl' },
    { p: [[0, 0], [5, 5]], c: 'blue', s: 2, sh: true },
    { p: [[0, 0], [5, 5]], c: 'javascript:1', s: 2, t: 'crayon', sh: 'yes' } as never,
  ]
  const out = repairData(JSON.parse(JSON.stringify(d))).ideas[0].strokes
  expect(out[0]).toEqual({ p: [[0, 0], [5, 5]], c: '#facc15', s: 16, t: 'hl' })
  expect(out[1]).toEqual({ p: [[0, 0], [5, 5]], c: 'blue', s: 2, sh: true })
  expect(out[2]).toEqual({ p: [[0, 0], [5, 5]], c: 'ink', s: 2 })
})

test('a note’s paper survives a reload; an unknown pattern or colour is dropped', () => {
  const d = sampleData()
  d.ideas[0] = { ...d.ideas[0], bg: 'lines', paper: 'sky' }
  d.ideas[1] = { ...d.ideas[1], bg: 'zebra', paper: 'url(x)' } as never
  const out = repairData(JSON.parse(JSON.stringify(d))).ideas
  expect(out[0]).toMatchObject({ bg: 'lines', paper: 'sky' })
  expect(out[1].bg).toBeUndefined()
  expect(out[1].paper).toBeUndefined()
})
