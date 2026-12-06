import { fromClipboardText } from './paste'

test('a pasted web address becomes a link block', () => {
  expect(fromClipboardText('  https://youtu.be/abc123  ')).toEqual({ type: 'link', lines: ['https://youtu.be/abc123'] })
})

test('pasted text becomes a memo, one line per line, without bullets', () => {
  expect(fromClipboardText('첫 줄\r\n\r\n  둘째 줄 https://a.example/x \n')).toEqual({ type: 'text', lines: ['첫 줄', '둘째 줄 https://a.example/x'], bullets: false })
})

test('nothing but spaces pastes nothing', () => {
  expect(fromClipboardText(' \n\t')).toBeNull()
})

test('an address that is not http or https is plain text', () => {
  expect(fromClipboardText('javascript:alert(1)')).toMatchObject({ type: 'text' })
})

test('very long text is cut so one paste cannot fill the device', () => {
  const r = fromClipboardText('가'.repeat(50_000))!
  expect(r.lines.join('').length).toBeLessThanOrEqual(20_000)
})
