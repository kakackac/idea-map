import { makeBlock } from '../model/templates'
import { listOf, remapChecks } from './list'

test('a memo has dots unless it says otherwise', () => {
  const b = makeBlock(1, 'text', 't', ['a'])
  expect(listOf(b)).toBe('dot')
  expect(listOf({ ...b, bullets: false })).toBe('none')
  expect(listOf({ ...b, bullets: false, list: 'num' })).toBe('num')
  expect(listOf({ ...b, list: 'weird' as never })).toBe('dot')
})

test('ticks follow their lines when the text is edited', () => {
  expect(remapChecks(['우유', '빵', '달걀'], [true, false, true], ['빵', '달걀', '새 줄', '우유'])).toEqual([false, true, false, true])
  expect(remapChecks(['a', 'a'], [true, false], ['a', 'a', 'a'])).toEqual([true, false, false])
  expect(remapChecks(['a'], undefined, ['a'])).toEqual([false])
})
