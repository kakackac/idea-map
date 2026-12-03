import { domToLines, plain, richToHtml } from './richText'

test('markers become mark, underline and strike', () => {
  expect(richToHtml('==a== __b__ ~~c~~')).toBe('<mark>a</mark> <u>b</u> <s>c</s>')
})

test('html in a line is escaped', () => {
  const out = richToHtml('<img src=x onerror=1>')
  expect(out).toContain('&lt;img')
  expect(out).not.toContain('<img')
})

test('an unbalanced marker stays as text', () => {
  expect(richToHtml('==열린')).toBe('==열린')
})

test('plain strips markers', () => {
  expect(plain('__==a==__')).toBe('a')
})

function el(html: string) {
  const d = document.createElement('div')
  d.innerHTML = html
  return d
}

test('domToLines reads lines and styles back into markers', () => {
  expect(
    domToLines(el('<div>a<u>b</u></div><div><span style="background-color: rgba(255,214,0,.5)">c</span></div><div><br></div>')),
  ).toEqual(['a__b__', '==c=='])
})

test('a transparent background inside a mark switches the highlighter off', () => {
  expect(domToLines(el('<div><mark><span style="background-color: transparent">x</span></mark></div>'))).toEqual(['x'])
})

test('css text-decoration counts as underline and strike', () => {
  expect(
    domToLines(el('<div><span style="text-decoration-line: underline">u</span> <span style="text-decoration: line-through">s</span></div>')),
  ).toEqual(['__u__ ~~s~~'])
})
