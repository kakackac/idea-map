import { sampleData } from './sample'
import { TEMPLATES, blocksFromTemplate } from './templates'

test('sample sectors come in the default order', () => {
  expect(sampleData().sectors.map((s) => s.name)).toEqual(['자유', '컨텐츠', '개발', '창업', '예술'])
})

test('sample ideas and links are internally consistent', () => {
  const d = sampleData()
  const keys = d.sectors.map((s) => s.k)
  for (const i of d.ideas) {
    expect(keys).toContain(i.s)
    const ids = i.blocks.map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of i.links) {
      expect(ids).toContain(l.a)
      expect(ids).toContain(l.b)
    }
  }
  expect(d.ideas[0].links.length).toBe(4)
})

test('dev template gives the six question blocks', () => {
  let n = 0
  expect(blocksFromTemplate('dev', () => ++n).map((b) => b.title)).toEqual([
    '핵심', '타깃', '핵심 기능·재미', '구현', '참고작과 차별점', '다음 단계',
  ])
})

test('there are seven templates', () => {
  expect(Object.keys(TEMPLATES)).toHaveLength(7)
})
