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
