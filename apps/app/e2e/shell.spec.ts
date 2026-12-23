import { expect, test } from '@playwright/test'

const TABS = ['Today', 'Goals', 'Habits', 'Journal', 'Progress']

test('every tab opens its screen and is marked as current', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const tab of TABS) {
    await nav.getByRole('link', { name: tab }).click()
    await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible()
    await expect(page).toHaveTitle(`${tab} · Goalwren`)
    await expect(nav.locator('[aria-current=page]')).toHaveText(tab)
  }
  expect(errors).toEqual([])
})

test('tabs sit at the bottom on a phone and at the side on a desktop', async ({
  page,
  isMobile,
}) => {
  await page.goto('/')
  const box = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
  const size = page.viewportSize()
  if (!box || !size) throw new Error('nothing to measure')
  if (isMobile) {
    expect(box.width).toBe(size.width)
    expect(Math.round(box.y + box.height)).toBe(size.height)
  } else {
    expect(box.width).toBe(240)
    expect(box.height).toBe(size.height)
  }
})

test('the theme choice applies at once and survives a restart', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/settings')
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-theme', 'light')
  await page.getByRole('radio', { name: 'Dark' }).check()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#121118')
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
})

test('the theme follows the device until the user chooses', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('settings can be reached from Today', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Settings' }).filter({ visible: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
})

test('an unknown address offers a way back', async ({ page }) => {
  await page.goto('/nowhere')
  await page.getByRole('link', { name: 'Go to Today' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('nothing is wider than a small phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 320, height: 640 })
  for (const path of ['/', '/goals', '/settings']) {
    await page.goto(path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})

test('reminders are not offered in a browser', async ({ page }) => {
  await page.goto('/settings')
  await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reminders' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send a test reminder' })).toHaveCount(0)
})

test('the component gallery is not in the built app', async ({ page }) => {
  await page.goto('/dev/components')
  await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible()
})
