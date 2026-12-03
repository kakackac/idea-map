import { formatNum, parseNum, sumRow } from './table'

test('parseNum reads numbers with commas and units', () => {
  expect(parseNum('12,000')).toBe(12000)
  expect(parseNum('8000원')).toBe(8000)
  expect(parseNum('')).toBeNull()
  expect(parseNum('상자')).toBeNull()
  expect(parseNum(undefined)).toBeNull()
})

test('sumRow adds numeric columns and labels the first', () => {
  expect(sumRow([['항목', '금액'], ['서버', '12,000'], ['도메인', '8000'], ['', '']])).toEqual(['합계', '20,000'])
})

test('a column with a non-numeric filled cell has no sum', () => {
  expect(sumRow([['항목', '금액'], ['서버', '12,000'], ['도메인', '미정']])).toEqual(['합계', ''])
})

test('a table with one cell has a one-cell sum row', () => {
  expect(sumRow([['']])).toEqual(['합계'])
  expect(sumRow([])).toEqual([])
})

test('formatNum keeps at most four decimals', () => {
  expect(formatNum(25200000)).toBe('25,200,000')
  expect(formatNum(1 / 3)).toBe('0.3333')
})
