import { applyTheme, readTheme, saveTheme } from './theme'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

test('light and dark are put on the page; following the system takes the mark off', () => {
  applyTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  applyTheme('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  applyTheme('system')
  expect(document.documentElement.dataset.theme).toBeUndefined()
})

test('the choice is remembered on this device', () => {
  expect(readTheme()).toBe('system')
  saveTheme('dark')
  expect(readTheme()).toBe('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
})

test('anything unexpected in storage means following the system', () => {
  localStorage.setItem('idea-map-theme', 'purple')
  expect(readTheme()).toBe('system')
})
