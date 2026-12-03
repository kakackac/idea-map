import { fileName, pdfPageSize } from './exportNote'

test('file names drop characters a file system refuses', () => {
  expect(fileName('a/b:c?', 'png')).toBe('abc.png')
  expect(fileName('중력을 돌리는 퍼즐 게임', 'pdf')).toBe('중력을 돌리는 퍼즐 게임.pdf')
})

test('an empty title falls back to a default name', () => {
  expect(fileName('  ', 'pdf')).toBe('아이디어.pdf')
  expect(fileName('???', 'png')).toBe('아이디어.png')
})

test('the pdf page matches the shape of the note', () => {
  expect(pdfPageSize(1200, 800)).toEqual({ orientation: 'landscape', format: [1200, 800] })
  expect(pdfPageSize(600, 900)).toEqual({ orientation: 'portrait', format: [600, 900] })
})
