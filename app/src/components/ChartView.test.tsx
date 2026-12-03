import { render, screen } from '@testing-library/react'
import { makeBlock } from '../model/templates'
import type { Block } from '../model/types'
import { ChartView } from './ChartView'

const chart = (extra: Partial<Block>) => makeBlock(1, 'chart', 't', [], 'y', extra)

test('a chart with no numbers explains what to type', () => {
  render(<ChartView block={chart({ rows: [['A', 'x']] })} />)
  expect(screen.getByText('왼쪽 칸에 이름, 오른쪽 칸에 숫자를 적어요.')).toBeInTheDocument()
})

test('a pie with one slice is a full circle', () => {
  const { container } = render(<ChartView block={chart({ kind: 'pie', rows: [['A', '5']] })} />)
  expect(container.querySelectorAll('circle')).toHaveLength(1)
  expect(screen.getByText('A 100%')).toBeInTheDocument()
})

test('a pie whose values are all zero draws no slices and no NaN', () => {
  const { container } = render(<ChartView block={chart({ kind: 'pie', rows: [['A', '0']] })} />)
  expect(container.innerHTML).not.toContain('NaN')
})

test('a line chart has one dot per row', () => {
  const { container } = render(<ChartView block={chart({ kind: 'line', rows: [['1월', '10'], ['2월', '14'], ['3월', '12'], ['4월', '18']] })} />)
  expect(container.querySelectorAll('circle')).toHaveLength(4)
})

test('a bar chart shows each name and value', () => {
  render(<ChartView block={chart({ rows: [['프로토타입', '3'], ['레벨', '1,200']] })} />)
  expect(screen.getByText('프로토타입')).toBeInTheDocument()
  expect(screen.getByText('1,200')).toBeInTheDocument()
})
