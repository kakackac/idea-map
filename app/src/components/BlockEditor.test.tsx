import { fireEvent, render, screen } from '@testing-library/react'
import { sampleData } from '../model/sample'
import { useStore } from '../store/store'
import { BlockEditor } from './BlockEditor'

beforeEach(() => {
  useStore.setState({ ...sampleData(), saveFailed: false })
})
const block = () => useStore.getState().ideas[0].blocks[0]
const type = (text: string) => {
  const box = screen.getByRole('textbox', { name: '내용' })
  box.innerHTML = `<div>${text}</div>`
  fireEvent.input(box)
}

test('memo text typed before the editor is closed some other way is kept', () => {
  const { unmount } = render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  type('새로 적은 <u>내용</u>')
  unmount()
  expect(block().lines).toEqual(['새로 적은 __내용__'])
})

test('what is being typed is saved when the page is hidden or left', () => {
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  type('떠나기 전')
  window.dispatchEvent(new Event('pagehide'))
  expect(block().lines).toEqual(['떠나기 전'])
})

test('deleting the block does not write it back', () => {
  const id = block().id
  const { unmount } = render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  type('지울 내용')
  fireEvent.click(screen.getByRole('button', { name: '삭제' }))
  unmount()
  expect(useStore.getState().ideas[0].blocks.some((b) => b.id === id)).toBe(false)
})

test('on a zoomed-out sheet the editor stays at reading size', () => {
  const { container } = render(<BlockEditor ideaId={1} block={block()} zoom={0.5} onClose={() => {}} />)
  expect((container.querySelector('.ed') as HTMLElement).style.transform).toBe('scale(2)')
})

const style = (name: string) => screen.getByRole('button', { name })

test('a memo can have dots, numbers, dashes, tick boxes or nothing in front of its lines', () => {
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  expect(style('글머리표 점')).toHaveAttribute('aria-pressed', 'true')
  for (const n of ['글머리표 없음', '글머리표 숫자', '글머리표 줄표', '체크리스트']) expect(style(n)).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(style('글머리표 숫자'))
  expect(style('글머리표 숫자')).toHaveAttribute('aria-pressed', 'true')
  expect(style('글머리표 점')).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(block().list).toBe('num')
})

test('ticks stay with their lines when a checklist is edited', () => {
  useStore.getState().updateBlock(1, block().id, { list: 'check', lines: ['우유', '빵'], checks: [false, true] })
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  const box = screen.getByRole('textbox', { name: '내용' })
  box.innerHTML = '<div>달걀</div><div>빵</div><div>우유</div>'
  fireEvent.input(box)
  fireEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(block().lines).toEqual(['달걀', '빵', '우유'])
  expect(block().checks).toEqual([false, true, false])
})

test('a title that is wiped stays empty', () => {
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={() => {}} />)
  fireEvent.change(screen.getByRole('textbox', { name: '블록 제목' }), { target: { value: '   ' } })
  fireEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(block().title).toBe('')
})

test('Enter in the title finishes, like 완료', () => {
  const onClose = vi.fn()
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={onClose} />)
  const t = screen.getByRole('textbox', { name: '블록 제목' })
  fireEvent.change(t, { target: { value: '고친 제목' } })
  fireEvent.keyDown(t, { key: 'Enter' })
  expect(onClose).toHaveBeenCalled()
  expect(block().title).toBe('고친 제목')
})

test('Enter while a Korean syllable is still being composed does not finish', () => {
  const onClose = vi.fn()
  render(<BlockEditor ideaId={1} block={block()} zoom={1} onClose={onClose} />)
  fireEvent.keyDown(screen.getByRole('textbox', { name: '블록 제목' }), { key: 'Enter', isComposing: true })
  expect(onClose).not.toHaveBeenCalled()
})

test('the kind of a graph is chosen once, when it is added, and not asked again', () => {
  const chart = useStore.getState().ideas[0].blocks.find((b) => b.type === 'chart')!
  render(<BlockEditor ideaId={1} block={chart} zoom={1} onClose={() => {}} />)
  for (const n of ['막대', '선', '원']) expect(screen.queryByRole('button', { name: n })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '완료' }))
  expect(useStore.getState().ideas[0].blocks.find((b) => b.id === chart.id)!.kind).toBe(chart.kind)
})

test('changing the address of a link forgets the old title', () => {
  const link = useStore.getState().ideas[0].blocks.find((b) => b.type === 'link')!
  useStore.getState().updateBlock(1, link.id, { name: '옛 제목' })
  render(<BlockEditor ideaId={1} block={{ ...link, name: '옛 제목' }} zoom={1} onClose={() => {}} />)
  fireEvent.change(screen.getByRole('textbox', { name: '내용' }), { target: { value: 'https://example.com/new' } })
  fireEvent.click(screen.getByRole('button', { name: '완료' }))
  const now = useStore.getState().ideas[0].blocks.find((b) => b.id === link.id)!
  expect(now.lines[0]).toBe('https://example.com/new')
  expect(now.name).toBeUndefined()
})
