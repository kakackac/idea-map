import { type Locator, type Page, expect, test } from '@playwright/test'

const pos = async (l: Locator) => l.evaluate((el: HTMLElement) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: parseFloat(el.style.width) }))
const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 12 })
  await page.mouse.up()
}

test('a note can be opened, arranged, connected, drawn on, extended, mapped, exported and kept', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))

  // 1. first screen → app → sector → note
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('아이디어 정리 맵')
  await page.getByRole('link', { name: '바로 시작하기' }).first().click()
  await page.getByRole('button', { name: '개발 2' }).click()
  await page.getByRole('tab', { name: '중력을 돌리는 퍼즐 게임' }).click()
  const blocks = page.locator('.sheet .world > .blk')
  await expect(blocks).toHaveCount(10)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)

  // 2. move a block
  const second = blocks.nth(1)
  const id2 = await second.getAttribute('data-b')
  const before = await pos(second)
  await drag(page, await centre(second.locator('h3')), { x: 40, y: 190 })
  const moved = await pos(second)
  expect(Math.abs(moved.x - before.x - 40)).toBeLessThanOrEqual(2)
  expect(Math.abs(moved.y - before.y - 190)).toBeLessThanOrEqual(2)
  await expect(page.locator('.ed')).toHaveCount(0)

  // 3. resize by the corner
  const first = blocks.nth(0)
  const w0 = (await pos(first)).w
  await drag(page, await centre(first.locator('.rz[data-h=se]')), { x: 80, y: 40 })
  expect((await pos(first)).w).toBeGreaterThan(w0 + 60)

  // 4. connect two blocks by dragging
  await page.getByRole('button', { name: '연결' }).click()
  const links = page.locator('.sheet .links path.lk')
  const n = await links.count()
  const from = await centre(first.locator('h3'))
  const to = await centre(blocks.nth(9).locator('h3'))
  await drag(page, from, { x: to.x - from.x, y: to.y - from.y })
  await expect(links).toHaveCount(n + 1)

  // 5. pen, partial erase, clear, undo
  await page.getByRole('tab', { name: '그리기' }).click()
  await page.getByRole('button', { name: '펜 굵기 8' }).click()
  const sheet = page.locator('main.sheet')
  await sheet.evaluate((el) => el.scrollTo(el.scrollWidth, el.scrollHeight))
  const box = (await sheet.boundingBox())!
  const y = box.y + box.height / 2
  const x0 = box.x + box.width / 2 - 200
  await page.mouse.move(x0, y)
  await page.mouse.down()
  await page.mouse.move(x0 + 400, y, { steps: 40 })
  await page.mouse.up()
  const strokes = page.locator('.sheet .ink g.stroke')
  await expect(strokes).toHaveCount(1)
  await page.getByRole('button', { name: '지우개' }).click()
  await drag(page, { x: x0 + 200, y: y - 30 }, { x: 0, y: 60 })
  await expect(strokes).toHaveCount(2)
  await page.getByRole('button', { name: '모두 지우기' }).click()
  await expect(strokes).toHaveCount(0)
  await page.getByRole('button', { name: '되돌리기' }).click()
  await expect(strokes).toHaveCount(2)

  // 5b. a rectangle, picked with the lasso and deleted
  await page.getByRole('button', { name: '사각형' }).click()
  await drag(page, { x: x0, y: y + 60 }, { x: 120, y: 80 })
  await expect(strokes).toHaveCount(3)
  await page.getByRole('button', { name: '올가미' }).click()
  await page.mouse.click(x0 + 60, y + 60)
  await expect(page.locator('.sheet .ink .picked')).toHaveCount(1)
  await page.getByRole('button', { name: '선택 삭제' }).click()
  await expect(strokes).toHaveCount(2)

  // 6. a budget table adds itself up
  await page.getByRole('tab', { name: '블록' }).click()
  await sheet.evaluate((el) => el.scrollTo(0, 0))
  await page.getByRole('button', { name: '표', exact: true }).click()
  await page.getByRole('button', { name: /예산표/ }).click()
  await page.getByLabel('2줄 1칸').fill('서버')
  await page.getByLabel('2줄 2칸').fill('12,000')
  await page.getByLabel('3줄 1칸').fill('도메인')
  await page.getByLabel('3줄 2칸').fill('8000')
  await page.getByRole('button', { name: '완료' }).click()
  await expect(page.locator('.sheet tfoot').last()).toContainText('20,000')
  await expect(blocks).toHaveCount(11)

  // 7. mind map and back to a block
  await page.getByRole('button', { name: '맵 보기' }).click()
  await page.locator('.map').getByRole('button', { name: '구현' }).click()
  await expect(page.getByLabel('블록 제목')).toHaveValue('구현')
  await page.getByRole('button', { name: '완료' }).click()

  // 8. export
  for (const [item, ext] of [['이미지(PNG)', '.png'], ['PDF', '.pdf']] as const) {
    await page.getByRole('button', { name: '내보내기' }).click()
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: item }).click()])
    expect(dl.suggestedFilename()).toBe('중력을 돌리는 퍼즐 게임' + ext)
    await dl.saveAs('/tmp/t/export' + ext)
    const { statSync } = await import('node:fs')
    expect(statSync('/tmp/t/export' + ext).size).toBeGreaterThan(20_000)
  }
  await expect(page.getByRole('alert')).toHaveCount(0)

  // 9. everything is still there after a reload
  await page.reload()
  await expect(blocks).toHaveCount(11)
  const again = await pos(page.locator(`.sheet .world > .blk[data-b="${id2}"]`))
  expect(again.x).toBe(moved.x)
  expect(again.y).toBe(moved.y)
  await expect(strokes).toHaveCount(2)
  await expect(links).toHaveCount(n + 1)

  // 10. no sideways page scroll on a phone
  await page.setViewportSize({ width: 400, height: 800 })
  for (const path of ['#/', '#/app/dev', '#/app/dev/1', '#/privacy']) {
    await page.goto('/' + path)
    await page.waitForTimeout(150)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(400)
  }

  expect(errors).toEqual([])
})
