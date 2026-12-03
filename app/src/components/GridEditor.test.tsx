import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { GridEditor, trimGrid } from './GridEditor'

function Host({ mode, start, seen }: { mode: 'table' | 'chart'; start: string[][]; seen: (v: string[][]) => void }) {
  const [v, setV] = useState(start)
  return (
    <GridEditor
      mode={mode}
      value={v}
      onChange={(n) => {
        seen(n)
        setV(n)
      }}
    />
  )
}

test('줄 + adds a row of empty cells', async () => {
  const seen = vi.fn()
  render(<Host mode="table" start={[['a', 'b'], ['c', 'd']]} seen={seen} />)
  await userEvent.click(screen.getByRole('button', { name: '줄 +' }))
  expect(seen).toHaveBeenLastCalledWith([['a', 'b'], ['c', 'd'], ['', '']])
})

test('줄 − keeps the header and one row', async () => {
  const seen = vi.fn()
  render(<Host mode="table" start={[['a', 'b'], ['c', 'd'], ['e', 'f']]} seen={seen} />)
  await userEvent.click(screen.getByRole('button', { name: '줄 −' }))
  expect(seen).toHaveBeenLastCalledWith([['a', 'b'], ['c', 'd']])
  await userEvent.click(screen.getByRole('button', { name: '줄 −' }))
  expect(seen).toHaveBeenCalledTimes(1)
})

test('칸 − does nothing at one column, 칸 + adds one', async () => {
  const seen = vi.fn()
  render(<Host mode="table" start={[['a'], ['c']]} seen={seen} />)
  await userEvent.click(screen.getByRole('button', { name: '칸 −' }))
  expect(seen).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '칸 +' }))
  expect(seen).toHaveBeenLastCalledWith([['a', ''], ['c', '']])
})

test('typing in a cell reports the new grid', async () => {
  const seen = vi.fn()
  render(<Host mode="table" start={[['', ''], ['', '']]} seen={seen} />)
  await userEvent.type(screen.getByLabelText('2줄 1칸'), '서버 비용')
  expect(seen).toHaveBeenLastCalledWith([['', ''], ['서버 비용', '']])
})

test('항목 + adds an empty pair and 항목 − keeps one', async () => {
  const seen = vi.fn()
  render(<Host mode="chart" start={[['A', '3']]} seen={seen} />)
  await userEvent.click(screen.getByRole('button', { name: '항목 −' }))
  expect(seen).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: '항목 +' }))
  expect(seen).toHaveBeenLastCalledWith([['A', '3'], ['', '']])
})

test('Enter moves to the cell below', async () => {
  render(<Host mode="chart" start={[['A', '3'], ['B', '5']]} seen={() => {}} />)
  await userEvent.click(screen.getByLabelText('1번 숫자'))
  await userEvent.keyboard('{Enter}')
  expect(screen.getByLabelText('2번 숫자')).toHaveFocus()
})

test('trimGrid trims every cell and fills ragged rows', () => {
  expect(trimGrid([[' a ', 'b'], ['c']])).toEqual([['a', 'b'], ['c', '']])
})
