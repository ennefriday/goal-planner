import type { Locator, Page } from '@playwright/test'

type Point = { x: number; y: number }
type Step = 'touchStart' | 'touchMove' | 'touchEnd'

async function centreOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox()
  if (!box) throw new Error('not on the screen')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A finger that speaks to the browser itself, because Playwright has no drag for fingers. */
async function finger(page: Page) {
  const touch = await page.context().newCDPSession(page)
  return (type: Step, at?: Point) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
}

const between = (from: Point, to: Point, share: number): Point => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

/** Drags something onto something else: a finger holds it first, a mouse does not. `over` runs before letting go. */
export async function drag(
  page: Page,
  what: Locator,
  onto: Locator,
  { isMobile, over }: { isMobile: boolean; over?: () => Promise<void> },
) {
  // Clear of the tabs of a phone.
  await what.evaluate((node) => node.scrollIntoView({ block: 'center' }))
  const from = await centreOf(what)
  if (!isMobile) {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 10, from.y)
    const to = await centreOf(onto)
    await page.mouse.move(to.x, to.y, { steps: 8 })
    await over?.()
    return page.mouse.up()
  }
  const send = await finger(page)
  await send('touchStart', from)
  await page.waitForTimeout(400)
  // The days come into view once it is lifted.
  const to = await centreOf(onto)
  for (let step = 1; step <= 8; step++) await send('touchMove', between(from, to, step / 8))
  await over?.()
  await send('touchEnd')
}

/** A finger goes over the days, `by` pixels to the side and `up` pixels up. */
export async function swipe(page: Page, from: number, by: number, up = 0) {
  const { y } = await centreOf(page.getByRole('grid'))
  const start = { x: from, y }
  const end = { x: from + by, y: y - up }
  const send = await finger(page)
  await send('touchStart', start)
  for (let step = 1; step <= 6; step++) {
    await send('touchMove', between(start, end, step / 6))
    await page.waitForTimeout(16)
  }
  await send('touchEnd')
}
