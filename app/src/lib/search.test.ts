import { sampleData } from '../model/sample'
import { searchNotes } from './search'

const d = sampleData()

test('finds text inside memos, wherever the note is', () => {
  const hits = searchNotes(d, '90도')
  expect(hits).toHaveLength(1)
  expect(hits[0]).toMatchObject({ ideaId: 1, sector: 'dev', idea: '중력을 돌리는 퍼즐 게임', blockId: 101 })
  expect(hits[0].text).toContain('90도씩 돌려')
  expect(hits[0].text).not.toMatch(/==|__|~~/)
})

test('finds note titles, block titles, table cells, graph rows and link titles', () => {
  expect(searchNotes(d, '퍼즐 게임').some((h) => h.blockId === null && h.ideaId === 1)).toBe(true)
  expect(searchNotes(d, '참고작').some((h) => h.where === '참고작과 차별점')).toBe(true)
  expect(searchNotes(d, '컨베이어')[0]).toMatchObject({ ideaId: 1 })
  expect(searchNotes(d, '프로토타입').length).toBeGreaterThan(0)
  const withName = { ...d, ideas: d.ideas.map((i) => ({ ...i, blocks: i.blocks.map((b) => (b.type === 'link' ? { ...b, name: '난이도 곡선 만들기 영상' } : b)) })) }
  expect(searchNotes(withName, '만들기 영상').some((h) => h.text === '난이도 곡선 만들기 영상')).toBe(true)
})

test('capital letters and spaces around the words do not matter', () => {
  expect(searchNotes(d, '  UNITY ')).toHaveLength(1)
})

test('nothing typed finds nothing, and the list is capped', () => {
  expect(searchNotes(d, '   ')).toEqual([])
  const many = { ...d, ideas: Array.from({ length: 80 }, (_, k) => ({ ...d.ideas[0], id: k + 1, t: '같은 제목' })) }
  expect(searchNotes(many, '같은 제목', 50)).toHaveLength(50)
})
