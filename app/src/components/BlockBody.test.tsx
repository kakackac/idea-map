import { render, screen } from '@testing-library/react'
import { makeBlock } from '../model/templates'
import { BlockBody } from './BlockBody'

test('html typed into a memo shows as text', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'text', 't', ['<b>x</b>'])} />)
  expect(screen.getByText('<b>x</b>')).toBeInTheDocument()
  expect(container.querySelector('b')).toBeNull()
})

test('markers in a memo become highlight, underline and strike', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'text', 't', ['==a== __b__ ~~c~~'])} />)
  expect(container.querySelector('mark')).toHaveTextContent('a')
  expect(container.querySelector('u')).toHaveTextContent('b')
  expect(container.querySelector('s')).toHaveTextContent('c')
})

test('an empty memo shows its question', () => {
  render(<BlockBody block={makeBlock(1, 'text', 't', [], 'y', { hint: '한 문장으로, 무엇을 만드나?' })} />)
  expect(screen.getByText('한 문장으로, 무엇을 만드나?')).toBeInTheDocument()
})

test('a one-cell table renders', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'table', 't', [], 'y', { cells: [['']] })} />)
  expect(container.querySelectorAll('th')).toHaveLength(1)
})

test('a table with no cells at all renders one empty header cell', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'table', 't')} />)
  expect(container.querySelectorAll('th')).toHaveLength(1)
})

test('a budget table shows the total', () => {
  const cells = [['항목', '금액'], ['서버', '12,000'], ['도메인', '8000'], ['', '']]
  const { container } = render(<BlockBody block={makeBlock(1, 'table', 't', [], 'y', { sum: true, cells })} />)
  expect(container.querySelector('tfoot')).toHaveTextContent('합계20,000')
})

test('a javascript: address never becomes a link', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'link', 't', ['javascript:alert(1)'])} />)
  expect(container.querySelector('a')).toBeNull()
  expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument()
})

test('an https address becomes a link that opens in a new tab', () => {
  render(<BlockBody block={makeBlock(1, 'link', 't', ['https://www.a.com/z', '메모'])} />)
  const a = screen.getByRole('link')
  expect(a).toHaveAttribute('href', 'https://www.a.com/z')
  expect(a).toHaveAttribute('rel', 'noopener noreferrer')
  expect(a).toHaveTextContent('a.com')
  expect(screen.getByText('메모')).toBeInTheDocument()
})

test('a calculation line shows its answer, other lines stay as written', () => {
  const { container } = render(<BlockBody block={makeBlock(1, 'math', 't', ['12000 * 3000 * 0.7', '1/0'])} />)
  expect(container.textContent).toContain('12000 * 3000 * 0.7 = 25,200,000')
  expect(container.textContent).not.toMatch(/Infinity|NaN/)
})

test('a photo block without a photo asks for one', () => {
  render(<BlockBody block={makeBlock(1, 'image', 't')} />)
  expect(screen.getByText('눌러서 사진을 골라주세요')).toBeInTheDocument()
})

test('a memo can be shown without the dots in front of its lines', () => {
  const { container, rerender } = render(<BlockBody block={makeBlock(1, 'text', 't', ['a', 'b'])} />)
  expect(container.querySelector('ul')).not.toHaveClass('plain')
  rerender(<BlockBody block={{ ...makeBlock(1, 'text', 't', ['a', 'b']), bullets: false }} />)
  expect(container.querySelector('ul')).toHaveClass('plain')
})

test('a link whose title is known shows the title', () => {
  render(<BlockBody block={{ ...makeBlock(1, 'link', 't', ['https://youtu.be/abc']), name: '레벨 디자인 강연' }} />)
  expect(screen.getByRole('link')).toHaveTextContent('레벨 디자인 강연')
  expect(screen.getByRole('link')).toHaveTextContent('youtu.be')
})
