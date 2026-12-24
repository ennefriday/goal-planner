import type { Page } from '@playwright/test'
import { expect, goTo, test } from './signed-in'

const PLACES = [
  'Today',
  'Goals',
  'Habits',
  'Routines',
  'Calendar',
  'Journal',
  'Progress',
  'Settings',
]
const IN_MORE = ['Routines', 'Calendar', 'Progress', 'Settings']

test('every screen in the menu opens and is marked as current', async ({ page, isMobile }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const name of PLACES) {
    await goTo(page, name)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page).toHaveTitle(`${name} · Goalwren`)
    const current = nav.locator('[aria-current]').filter({ visible: true })
    await expect(current).toHaveText(isMobile && IN_MORE.includes(name) ? 'More' : name)
  }
  expect(errors).toEqual([])
})

test('the sidebar lists every screen in order', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only')
  await page.goto('/')
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link')
  await expect(links).toHaveText(PLACES)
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
  await page.goto('/settings/look')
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

test('back closes More first, and leaves the screen after that', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.goto('/')
  await goTo(page, 'Goals')
  const more = page.getByRole('button', { name: 'More' })
  await more.click()
  const sheet = page.getByRole('dialog', { name: 'More' })
  await expect(sheet.getByRole('link')).toHaveText(IN_MORE)
  await page.waitForFunction(() => history.state?.goalwrenSheets === 1)
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(page).toHaveTitle('Goals · Goalwren')
  await expect(more).toBeFocused()
  await goTo(page, 'Settings')
  await expect(page).toHaveTitle('Settings · Goalwren')
  await page.goBack()
  await expect(page).toHaveTitle('Goals · Goalwren')
})

test('an unknown address offers a way back', async ({ page }) => {
  await page.goto('/nowhere')
  await page.getByRole('link', { name: 'Go to Today' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('nothing is wider than a small phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 320, height: 640 })
  const pages = ['account', 'look', 'day', 'reminders', 'lock', 'areas', 'data', 'about']
  for (const path of [
    '/',
    '/goals',
    '/calendar',
    '/settings',
    ...pages.map((name) => `/settings/${name}`),
  ]) {
    await page.goto(path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})

test('the component gallery is not in the built app', async ({ page }) => {
  await page.goto('/dev/components')
  await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible()
})

const moving = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .map((each) => (each as CSSAnimation).animationName)
      .filter((name) => name?.startsWith('nav-')),
  )

test('an icon in the menu moves when it is tapped, and stays still with reduced motion', async ({
  page,
}) => {
  await page.goto('/')
  const goals = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Goals', exact: true })
  await goals.click()
  expect(await moving(page)).toEqual(['nav-wave'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await goals.click()
  expect(await moving(page)).toEqual([])
})

test('a control gives a little while it is pressed, and is back after', async ({ page }) => {
  await page.goto('/goals')
  const add = page.getByRole('main').getByRole('button', { name: 'Add a goal' }).last()
  const given = () =>
    add.evaluate((element) => {
      const { scale, translate } = getComputedStyle(element)
      return [scale, translate].some((value) => value !== 'none')
    })
  await add.hover()
  expect(await given()).toBe(false)
  await page.mouse.down()
  await expect.poll(given).toBe(true)
  // Letting go elsewhere, so that nothing opens over it.
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await expect.poll(given).toBe(false)
})
