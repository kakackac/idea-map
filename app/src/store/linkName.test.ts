import { sampleData } from '../model/sample'
import { nameLink } from './linkName'
import { useStore } from './store'

const st = () => useStore.getState()
beforeEach(() => useStore.setState({ ...sampleData(), saveFailed: false }))
const link = () => st().ideas[0].blocks.find((b) => b.type === 'link')!

test('a YouTube link block gets the video title', async () => {
  st().updateBlock(1, link().id, { lines: ['https://youtu.be/abc', '메모'] })
  await nameLink(1, link().id, async () => '강연 제목')
  expect(link().name).toBe('강연 제목')
  expect(link().lines).toEqual(['https://youtu.be/abc', '메모'])
})

test('a title that arrives after the address was changed is dropped', async () => {
  st().updateBlock(1, link().id, { lines: ['https://youtu.be/abc'], name: undefined })
  const id = link().id
  await nameLink(1, id, async () => {
    st().updateBlock(1, id, { lines: ['https://youtu.be/other'] })
    return '옛 제목'
  })
  expect(link().name).toBeUndefined()
})

test('a block that is gone by then is left alone', async () => {
  const id = link().id
  await nameLink(1, id, async () => {
    st().removeBlock(1, id)
    return 'x'
  })
  expect(st().ideas[0].blocks.some((b) => b.id === id)).toBe(false)
})
