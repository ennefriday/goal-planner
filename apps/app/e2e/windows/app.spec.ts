import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { openNews } from '../news/open'
import { openPage } from '../settings/open'
import { expect, goTo } from '../signed-in'
import { settled, test } from '../tasks/open'
import { onWindows } from './computer'

const line = (page: Page) => page.getByRole('status').filter({ hasText: 'A new version is ready' })
const looks = (page: Page) =>
  page.evaluate(() => window.computer.calls.filter((name) => name === 'update_look').length)
/** The clock runs, and can be moved on, unlike in the other tests. */
async function open(page: Page, path = '/') {
  await page.clock.install({ time: '2026-12-23T09:00:00' })
  await page.goto(path)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible()
}
const titleBar = (page: Page) => page.evaluate(() => window.computer.titleBar)

test('a new version is named in About and in News, and nowhere else', async ({ page }) => {
  await onWindows(page, { update: '0.2.0' })
  await open(page)
  await expect(line(page)).toHaveCount(0)
  await page.clock.fastForward(6000)
  await expect.poll(() => looks(page)).toBe(1)
  await expect(line(page)).toHaveCount(0)
  await openNews(page)
  await expect(line(page)).toContainText('0.2.0')
  await expect(page.getByText('Nothing new.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Back' }).click()
  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await expect(line(page)).toContainText('0.2.0')

  // If the installer doesn't start, the app is still here and says so.
  await page.evaluate(() => {
    console.error = () => {}
  })
  await line(page).getByRole('button', { name: 'Restart now' }).click()
  await expect(line(page)).toContainText('That didn’t work. Close Goalwren and open it again.')
})

test('without a new version it says nothing, and looks once a day', async ({ page }) => {
  await onWindows(page)
  await open(page, '/settings/about')
  await page.clock.fastForward(6000)
  await expect.poll(() => looks(page)).toBe(1)
  await page.clock.fastForward('23:00:00')
  expect(await looks(page)).toBe(1)
  await page.clock.fastForward('02:00:00')
  await expect.poll(() => looks(page)).toBe(2)
  await expect(line(page)).toHaveCount(0)
})

test('without a connection it tries again in an hour', async ({ page }) => {
  await onWindows(page, { update: 'offline' })
  await open(page, '/settings/about')
  await page.clock.fastForward(6000)
  await expect.poll(() => looks(page)).toBe(1)
  await page.evaluate(() => window.computer.online('0.2.0'))
  await page.clock.fastForward('01:01:00')
  await expect(line(page)).toBeVisible()
})

test('a browser never looks', async ({ page }) => {
  await open(page, '/settings/about')
  await page.clock.fastForward(6000)
  await expect(page.getByText(/^Goalwren \d/)).toBeVisible()
  await expect(line(page)).toHaveCount(0)
})

test('the title bar follows the app’s theme', async ({ page }) => {
  await onWindows(page)
  await open(page, '/settings/look')
  expect(await titleBar(page)).toBeNull()
  await page.getByRole('radio', { name: 'Dark' }).check({ force: true })
  await expect.poll(() => titleBar(page)).toBe('dark')
  await page.getByRole('radio', { name: 'Light' }).check({ force: true })
  await expect.poll(() => titleBar(page)).toBe('light')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the line has no automatic accessibility problems, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await onWindows(page, { update: '0.2.0' })
    await open(page, '/settings/about')
    await page.clock.fastForward(6000)
    await expect(line(page)).toBeVisible()
    await settled(page)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  })
}
