import { expect, test } from '@playwright/test'

const open = async (page: import('@playwright/test').Page) => {
  await page.goto('/#/app/dev')
  await page.getByRole('tab', { name: '아이디어 정리 노트 앱' }).click()
  await expect(page.locator('.sheet .world > .blk').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
const blocks = (page: import('@playwright/test').Page) => page.locator('.sheet .world > .blk')

test('typing, double-clicking and pasting put things straight onto the paper', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // The video title comes from YouTube; here a stand-in answers.
  await page.route('https://www.youtube.com/oembed**', (r) => r.fulfill({ json: { title: '레벨 디자인 강연' }, headers: { 'access-control-allow-origin': '*' } }))
  await open(page)
  const n = await blocks(page).count()
  const sheet = (await page.locator('main.sheet').boundingBox())!

  // 1. point at empty paper and just type
  await page.mouse.move(sheet.x + 700, sheet.y + 420)
  await page.keyboard.type('hello world')
  await expect(page.getByRole('textbox', { name: '내용' })).toHaveText('hello world')
  await page.keyboard.press('Escape')
  await expect(blocks(page)).toHaveCount(n + 1)
  const typed = blocks(page).nth(n)
  await expect(typed).toContainText('hello world')
  await expect(typed.locator('ul')).toHaveClass(/plain/)
  const tb = (await typed.boundingBox())!
  expect(Math.abs(tb.x - (sheet.x + 700))).toBeLessThan(40)

  // 2. double-click empty paper
  await page.mouse.dblclick(sheet.x + 900, sheet.y + 520)
  await page.keyboard.type('second')
  await page.getByRole('button', { name: '완료' }).click()
  await expect(blocks(page)).toHaveCount(n + 2)

  // 3. paste text, then a YouTube address
  await page.mouse.move(sheet.x + 500, sheet.y + 560)
  await page.evaluate(() => navigator.clipboard.writeText('붙여 넣은 첫 줄\n둘째 줄'))
  await page.keyboard.press('ControlOrMeta+V')
  await expect(blocks(page)).toHaveCount(n + 3)
  await expect(blocks(page).nth(n + 2)).toContainText('둘째 줄')
  await page.evaluate(() => navigator.clipboard.writeText('https://youtu.be/abc123'))
  await page.keyboard.press('ControlOrMeta+V')
  await expect(blocks(page)).toHaveCount(n + 4)
  await expect(blocks(page).nth(n + 3).getByRole('link')).toContainText('레벨 디자인 강연')

  // 4. Ctrl + wheel zooms, keeping the spot under the pointer
  const zv = page.locator('.tools .zv')
  const before = await zv.innerText()
  await page.mouse.move(sheet.x + 300, sheet.y + 300)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -300)
  await page.keyboard.up('Control')
  await expect(zv).not.toHaveText(before)
  expect(parseInt(await zv.innerText())).toBeGreaterThan(parseInt(before))
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('two fingers spread apart zoom in', async ({ page, context }) => {
    await open(page)
    const zv = page.locator('.tools .zv')
    const before = parseInt(await zv.innerText())
    const cdp = await context.newCDPSession(page)
    const s = (await page.locator('main.sheet').boundingBox())!
    const [cx, cy] = [s.x + s.width / 2, s.y + 420]
    const two = (d: number) => [{ x: cx - d, y: cy, id: 0 }, { x: cx + d, y: cy, id: 1 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(40) })
    for (const d of [50, 60, 70, 80]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(d) })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(zv).toHaveText(before * 2 + '%')
    // Nothing was added or moved by the two fingers.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  })
})

test('a memo can become a checklist whose boxes are ticked on the paper, and lose its title', async ({ page }) => {
  await open(page)
  const sheet = (await page.locator('main.sheet').boundingBox())!
  const n = await blocks(page).count()
  await page.mouse.dblclick(sheet.x + 700, sheet.y + 420)
  await page.keyboard.type('milk')
  await page.keyboard.press('Enter')
  await page.keyboard.type('bread')
  await page.getByRole('button', { name: '체크리스트' }).click()
  await page.getByRole('button', { name: '완료' }).click()
  const memo = blocks(page).nth(n)
  await expect(memo.locator('h3')).toHaveCount(0)
  const boxes = memo.getByRole('checkbox')
  await expect(boxes).toHaveCount(2)
  await boxes.nth(1).click()
  await expect(boxes.nth(1)).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.ed')).toHaveCount(0)
  // Kept after a reload.
  await page.reload()
  await expect(blocks(page).nth(n).getByRole('checkbox').nth(1)).toHaveAttribute('aria-checked', 'true')

  // An existing block: wipe the title, press Enter, and the title is gone.
  const first = blocks(page).first()
  await first.locator('h3').click()
  const title = page.getByRole('textbox', { name: '블록 제목' })
  await title.fill('')
  await title.press('Enter')
  await expect(page.locator('.ed')).toHaveCount(0)
  await expect(first.locator('h3')).toHaveCount(0)
})
