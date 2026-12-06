import { beforeEach, expect, test, vi } from 'vitest'

const m = vi.hoisted(() => ({
  native: false,
  written: [] as { path: string; data: string; directory: string }[],
  shared: [] as { title?: string; files?: string[] }[],
  back: (_e: { canGoBack: boolean }) => {},
  exits: 0,
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => m.native } }))
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    writeFile: async (a: { path: string; data: string; directory: string }) => {
      m.written.push(a)
      return { uri: 'file:///cache/' + a.path }
    },
  },
}))
vi.mock('@capacitor/share', () => ({ Share: { share: async (a: { title?: string; files?: string[] }) => void m.shared.push(a) } }))
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: async (name: string, fn: (e: { canGoBack: boolean }) => void) => {
      if (name === 'backButton') m.back = fn
      return { remove: async () => {} }
    },
    exitApp: async () => void m.exits++,
  },
}))
vi.mock('@capacitor/browser', () => ({ Browser: { open: async () => {}, close: async () => {} } }))

import { nativeShell, saveFile, watchBackButton } from './native'

beforeEach(() => {
  m.native = false
  m.written.length = 0
  m.shared.length = 0
  m.exits = 0
})

test('in a browser a file is saved with a download link', async () => {
  const made: string[] = []
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => {}
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    made.push(this.download)
  })
  await saveFile(new Blob(['hi']), 'note.png')
  expect(made).toEqual(['note.png'])
  expect(m.written).toEqual([])
  click.mockRestore()
})

test('inside the store app a file is written to the cache and handed to the share sheet', async () => {
  m.native = true
  await saveFile(new Blob(['hi']), 'note.pdf')
  expect(m.written).toEqual([{ path: 'note.pdf', data: btoa('hi'), directory: 'CACHE' }])
  expect(m.shared).toEqual([{ title: 'note.pdf', files: ['file:///cache/note.pdf'] }])
})

test('there is a shell only inside the store app', () => {
  expect(nativeShell()).toBeNull()
  m.native = true
  expect(nativeShell()?.redirect).toBe('app.ssiat.note://login')
})

test('the Android back button goes back a screen, and leaves the app from the first one', () => {
  m.native = true
  const back = vi.spyOn(history, 'back').mockImplementation(() => {})
  watchBackButton()
  m.back({ canGoBack: true })
  expect(back).toHaveBeenCalledTimes(1)
  expect(m.exits).toBe(0)
  m.back({ canGoBack: false })
  expect(m.exits).toBe(1)
  back.mockRestore()
})
