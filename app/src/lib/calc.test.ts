import { calc } from './calc'

test.each([
  ['12000 * 3000 * 0.7', 25200000],
  ['(2+3)^2', 25],
  ['50%*200', 100],
  ['-3+5', 2],
  ['12,000 × 3', 36000],
])('calc(%s) = %s', (src, want) => {
  expect(calc(src)).toBeCloseTo(want, 6)
})

test.each(['12', 'abc', '가격 × 3', '2*(3', '1/0', '', '2++', '()'])('calc(%s) gives no result', (src) => {
  expect(calc(src)).toBeNull()
})
