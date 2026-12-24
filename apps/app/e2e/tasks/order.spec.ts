import type { Page } from '@playwright/test'
import { expect, namesIn, restart, row, savedOrder, settled, test } from './open'

const THREE = ['One', 'Two', 'Three'].map((title, sort) => ({ title, due: 0, sort }))

async function centreOf(page: Page, title: string) {
  const box = await row(page, title).boundingBox()
  if (!box) throw new Error(`${title} is not on the screen`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('a task is dragged to another place, and stays there', async ({
  page,
  openTasks,
  isMobile,
  server,
  me,
}) => {
  await openTasks(page, THREE)
  await settled(page)
  const from = await centreOf(page, 'One')
  const to = await centreOf(page, 'Three')
  if (isMobile) {
    // A finger holds first. Playwright has no drag for fingers, so this speaks to the browser itself.
    const touch = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === undefined ? [] : [{ x: from.x, y }],
      })
    await send('touchStart', from.y)
    await page.waitForTimeout(400)
    for (let step = 1; step <= 8; step++)
      await send('touchMove', from.y + ((to.y - from.y) * step) / 8)
    await send('touchEnd')
  } else {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 8 })
    await page.mouse.up()
  }
  await expect.poll(() => namesIn(page, 'Today')).toEqual(['Two', 'Three', 'One'])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect
    .poll(() => savedOrder(server, me), { timeout: 15_000 })
    .toEqual(['Two', 'Three', 'One'])
  await restart(page)
  await expect.poll(() => namesIn(page, 'Today')).toEqual(['Two', 'Three', 'One'])
})

test('a finger that moves at once scrolls, and drags nothing', async ({
  page,
  openTasks,
  isMobile,
}) => {
  test.skip(!isMobile, 'phones only')
  const many = Array.from({ length: 30 }, (_, sort) => ({ title: `Task ${sort}`, due: 0, sort }))
  await openTasks(page, many)
  await settled(page)
  const before = await namesIn(page, 'Today')
  const { x, y } = await centreOf(page, 'Task 4')
  const touch = await page.context().newCDPSession(page)
  await touch.send('Input.synthesizeScrollGesture', { x, y, yDistance: -300, speed: 1500 })
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  expect(await namesIn(page, 'Today')).toEqual(before)
})

test('the order can be changed with the keyboard alone', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  await openTasks(page, THREE)
  await page.getByRole('button', { name: 'Change the order' }).press('Enter')
  await page.getByRole('button', { name: 'Move Three up' }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Three, 2 of 3' })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Move Three up' })).toBeFocused()
  await page.getByRole('button', { name: 'Done with the order' }).press('Enter')
  await expect.poll(() => namesIn(page, 'Today')).toEqual(['One', 'Three', 'Two'])
  await expect
    .poll(() => savedOrder(server, me), { timeout: 15_000 })
    .toEqual(['One', 'Three', 'Two'])
  await restart(page)
  await expect.poll(() => namesIn(page, 'Today')).toEqual(['One', 'Three', 'Two'])
})
