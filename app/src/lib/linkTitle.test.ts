import { fetchLinkTitle, isYouTube } from './linkTitle'

const ok = (body: unknown) => vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => ({ ok: true, json: async () => body }) as Response)

test('YouTube addresses are recognised in their usual forms', () => {
  for (const u of ['https://www.youtube.com/watch?v=abc', 'https://youtu.be/abc', 'https://m.youtube.com/watch?v=abc', 'https://youtube.com/shorts/abc']) expect(isYouTube(u)).toBe(true)
  for (const u of ['https://example.com/watch?v=abc', 'https://notyoutube.com/x', 'youtube', '']) expect(isYouTube(u)).toBe(false)
})

test('the title of a YouTube video is asked from YouTube itself', async () => {
  const f = ok({ title: '  레벨 디자인 강연  ' })
  expect(await fetchLinkTitle('https://youtu.be/abc', f)).toBe('레벨 디자인 강연')
  const asked = new URL(String(f.mock.calls[0][0]))
  expect(asked.origin + asked.pathname).toBe('https://www.youtube.com/oembed')
  expect(asked.searchParams.get('url')).toBe('https://youtu.be/abc')
})

test('other sites are never asked', async () => {
  const f = ok({ title: 'x' })
  expect(await fetchLinkTitle('https://example.com/a', f)).toBeNull()
  expect(f).not.toHaveBeenCalled()
})

test('no title comes back as nothing, not as an error', async () => {
  expect(await fetchLinkTitle('https://youtu.be/abc', vi.fn(async () => Promise.reject(new Error('blocked'))))).toBeNull()
  expect(await fetchLinkTitle('https://youtu.be/abc', vi.fn(async () => ({ ok: false, json: async () => ({}) }) as Response))).toBeNull()
  expect(await fetchLinkTitle('https://youtu.be/abc', ok({ title: 42 }))).toBeNull()
})

test('an overlong title is cut', async () => {
  expect((await fetchLinkTitle('https://youtu.be/abc', ok({ title: 'a'.repeat(500) })))!.length).toBeLessThanOrEqual(120)
})
