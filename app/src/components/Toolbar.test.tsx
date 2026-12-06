import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toolbar } from './Toolbar'

type Props = Parameters<typeof Toolbar>[0]
const show = (over: Partial<Props> = {}) => {
  const p: Props = {
    mode: 'edit', mapOn: false, zoom: 0.8, pen: { c: 'ink', s: 2.6 }, eraser: 'part', picked: 0, canUndo: false, canRedo: false,
    onDraw: vi.fn(), onAdd: vi.fn(), onMode: vi.fn(), onPen: vi.fn(), onEraser: vi.fn(), onClear: vi.fn(), onUndo: vi.fn(), onRedo: vi.fn(),
    onPickedDelete: vi.fn(), onPickedCopy: vi.fn(), onMap: vi.fn(), onZoom: vi.fn(), exportMenu: null, ...over,
  }
  render(<Toolbar {...p} />)
  return p
}
const names = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)

test('one bar holds everything: blocks to add, then 선택, 그리기 and 연결; drawing tools wait until 그리기 is on', async () => {
  const p = show()
  expect(screen.queryByRole('tab')).toBeNull()
  const all = names()
  expect(all).toEqual(expect.arrayContaining(['메모', '표', '선택', '그리기', '연결', '맵 보기']))
  expect(all.indexOf('그리기')).toBe(all.indexOf('선택') + 1)
  expect(screen.getByRole('button', { name: '그리기' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('button', { name: '형광펜' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: '그리기' }))
  expect(p.onDraw).toHaveBeenCalled()
})

test('with 그리기 on, a second bar holds pens, shapes, eraser and lasso, and the first bar stays', async () => {
  const p = show({ mode: 'pen' })
  expect(screen.getByRole('button', { name: '그리기' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '선택' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: '메모' })).toBeInTheDocument()
  for (const n of ['펜', '연필', '형광펜', '지우개', '올가미', '직선', '화살표', '사각형', '원']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '펜' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: '형광펜' }))
  expect(p.onMode).toHaveBeenCalledWith('hl')
  await userEvent.click(screen.getByRole('button', { name: '사각형' }))
  expect(p.onMode).toHaveBeenCalledWith('rect')
  await userEvent.click(screen.getByRole('button', { name: '선택' }))
  expect(p.onMode).toHaveBeenCalledWith('edit')
})

test('a pen has ten colours, any other colour by hand, and its widths', async () => {
  const p = show({ mode: 'pencil', pen: { c: 'red', s: 2.6 } })
  expect(screen.getAllByRole('button', { name: /^펜 색 / })).toHaveLength(10)
  expect(screen.getByRole('button', { name: '펜 색 빨강' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: '펜 색 보라' }))
  expect(p.onPen).toHaveBeenCalledWith({ c: '#8b5cf6', s: 2.6 })
  await userEvent.click(screen.getByRole('button', { name: '펜 굵기 8' }))
  expect(p.onPen).toHaveBeenCalledWith({ c: 'red', s: 8 })
  expect(screen.getByLabelText('펜 색 직접 고르기')).toHaveAttribute('type', 'color')
})

test('the highlighter offers wide tips', () => {
  show({ mode: 'hl', pen: { c: '#facc15', s: 16 } })
  expect(screen.getByRole('button', { name: '펜 굵기 16' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: '펜 굵기 1.6' })).toBeNull()
})

test('the eraser rubs out part of a stroke or whole strokes, or everything', async () => {
  const p = show({ mode: 'erase', eraser: 'part' })
  expect(screen.getByRole('button', { name: '부분 지우기' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(screen.getByRole('button', { name: '획 지우기' }))
  expect(p.onEraser).toHaveBeenCalledWith('stroke')
  await userEvent.click(screen.getByRole('button', { name: '모두 지우기' }))
  expect(p.onClear).toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: /^펜 색 / })).toBeNull()
})

test('with strokes picked by the lasso they can be deleted, copied or recoloured', async () => {
  const p = show({ mode: 'lasso', picked: 2 })
  await userEvent.click(screen.getByRole('button', { name: '선택 삭제' }))
  expect(p.onPickedDelete).toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '선택 복제' }))
  expect(p.onPickedCopy).toHaveBeenCalled()
  expect(screen.getAllByRole('button', { name: /^펜 색 / })).toHaveLength(10)
})

test('nothing picked: the lasso offers no delete', () => {
  show({ mode: 'lasso', picked: 0 })
  expect(screen.queryByRole('button', { name: '선택 삭제' })).toBeNull()
})

test('undo and redo follow what there is to undo and redo', () => {
  show({ mode: 'pen', canUndo: true, canRedo: false })
  expect(screen.getByRole('button', { name: '되돌리기' })).toBeEnabled()
  expect(screen.getByRole('button', { name: '다시 하기' })).toBeDisabled()
})

test('the bar holds the zoom: the size, and a step either way; also while the map is shown', async () => {
  const p = show()
  const bar = screen.getByRole('toolbar', { name: '도구' })
  expect(within(bar).getByText('80%')).toBeInTheDocument()
  await userEvent.click(within(bar).getByRole('button', { name: '확대' }))
  await userEvent.click(within(bar).getByRole('button', { name: '축소' }))
  expect((p.onZoom as ReturnType<typeof vi.fn>).mock.calls).toEqual([[1], [-1]])
})

test('the map view keeps the zoom in its bar', () => {
  show({ mapOn: true })
  expect(within(screen.getByRole('toolbar', { name: '도구' })).getByRole('button', { name: '확대' })).toBeInTheDocument()
})
