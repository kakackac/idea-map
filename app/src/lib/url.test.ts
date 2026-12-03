import { safeUrl } from './url'

test('http and https urls are allowed', () => {
  expect(safeUrl('https://a.com/x')?.hostname).toBe('a.com')
  expect(safeUrl(' http://a.com ')?.protocol).toBe('http:')
})

test.each(['javascript:alert(1)', 'not a url', undefined, 'data:text/html,x'])('%s is rejected', (u) => {
  expect(safeUrl(u)).toBeNull()
})
