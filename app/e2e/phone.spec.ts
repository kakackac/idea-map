import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('on a phone the note gets most of the screen and the map opens on its centre', async ({ page }) => {
  await page.goto('/#/app/dev')
  await page.getByRole('tab', { name: '중력을 돌리는 퍼즐 게임' }).tap()
  await expect(page.locator('.sheet .world > .blk').first()).toBeVisible()
  const sheet = page.locator('main.sheet')
  const box = (await sheet.boundingBox())!
  // Everything above the note (title, sectors, tabs, tools) fits in the top third.
  expect(box.y).toBeLessThan(844 / 3)
  expect(Math.min(box.y + box.height, 844) - box.y).toBeGreaterThan(844 * 0.6)
  // No sideways scrolling of the page itself.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

  // The tools are one row that scrolls: the last one can be reached and used.
  await page.getByRole('button', { name: '맵 보기' }).tap()
  const centre = (await page.locator('.world.map .mc').boundingBox())!
  expect(centre.x).toBeGreaterThanOrEqual(0)
  expect(centre.x + centre.width).toBeLessThanOrEqual(390)
  // Readable: not shrunk below 60%.
  await expect(page.locator('.tools .zv')).toHaveText(/^(6|7|8|9|10)0%$/)

  // The export choices are fully on screen.
  await page.getByRole('button', { name: '맵 보기 끄기' }).tap()
  await page.getByRole('button', { name: '내보내기' }).tap()
  const pop = (await page.getByRole('menu').boundingBox())!
  expect(pop.x).toBeGreaterThanOrEqual(0)
  expect(pop.y + pop.height).toBeLessThanOrEqual(844)
})
