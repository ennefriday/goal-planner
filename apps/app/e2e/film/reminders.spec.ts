// biome-ignore-all lint: a tool, not a test. Reminders and the bell, for the films.
import { onAndroid } from '../phone'
import { expect, onPhone, ready, shoot, test } from './shoot'

onPhone()

/** New since this moment: the badge of yesterday, and the deadlines that came near. */
const SEEN = '2026-12-21T12:00:00Z'

test('notifications, and quiet hours', async ({ page, film }) => {
  // The settings show most only where reminders can be set, so the phone is imitated.
  await onAndroid(page)
  await film({ path: '/settings/reminders' })
  await page.waitForTimeout(1000)
  await shoot(page, 'notifications-long', { long: true })
  await page.setViewportSize({ width: 390, height: 844 })
  const quiet = page.getByRole('switch', { name: /Quiet hours/ })
  if (!(await quiet.isChecked())) await quiet.click()
  await page.waitForTimeout(900)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await ready(page)
  await shoot(page, 'quiet-hours', { at: { 'switch:Quiet hours': quiet } })
})

test('bell-dot', async ({ page, film }) => {
  await film({ life: { done: 3, seen: SEEN } })
  const bell = page.getByRole('link', { name: /^News/ })
  await expect(bell.locator('[data-dot]')).toBeVisible()
  await page.waitForTimeout(2000)
  await shoot(page, 'bell-dot', { at: { 'button:News': bell } })
})

test('news-long', async ({ page, film }) => {
  await film({ path: '/news', life: { seen: SEEN } })
  await page.locator('main li').first().waitFor()
  await page.waitForTimeout(900)
  await shoot(page, 'news-long', { long: 2600 })
})
