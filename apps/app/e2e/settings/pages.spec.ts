import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import app from '../../package.json' with { type: 'json' }
import type { FakeSupabase } from '../fake-supabase'
import { expect, goTo, test } from '../signed-in'
import { openPage, pageLink, pageList, screenIsHere } from './open'

test.use({ locale: 'en-GB', timezoneId: 'Africa/Lagos' })

const PAGES = [
  ['account', 'Account'],
  ['look', 'Look'],
  ['day', 'Your day'],
  ['reminders', 'Notifications'],
  ['lock', 'Journal lock'],
  ['areas', 'Areas'],
  ['data', 'Your data'],
  ['about', 'About'],
] as const

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const current = (page: Page) =>
  page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]')
const profile = (server: FakeSupabase, me: { id: string }) =>
  server.data.account(me.id).get('profiles', me.id)
/** A wide screen keeps the list beside the page. */
const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768

async function problems(page: Page) {
  // Tall enough that nothing is half scrolled away behind the tabs.
  const size = page.viewportSize() ?? { width: 412, height: 800 }
  await page.setViewportSize({ width: size.width, height: 2400 })
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  await page.setViewportSize(size)
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

test('every page opens from the list and by its address, and leads back', async ({ page }) => {
  await page.goto('/')
  await goTo(page, 'Settings')
  const wide = isWide(page)
  await expect(page).toHaveURL(wide ? '/settings/account' : '/settings')
  await expect(pageList(page).getByRole('link')).toHaveCount(PAGES.length)
  for (const [path, label] of PAGES) {
    await openPage(page, label)
    await expect(page).toHaveURL(`/settings/${path}`)
    await expect(current(page).first()).toBeAttached()
    if (wide) {
      await expect(pageLink(page, label)).toHaveAttribute('aria-current', 'page')
      await expect(page).toHaveTitle('Settings · Goalwren')
    } else {
      await expect(pageList(page)).toHaveCount(0)
      await expect(page).toHaveTitle(`${label} · Goalwren`)
      await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible()
    }
  }
  for (const [path, label] of PAGES) {
    await page.goto(`/settings/${path}`)
    await expect(region(page, label)).toBeVisible()
  }
})

test('the back arrow returns to the list, and so does the phone’s back button', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'phones only')
  await page.goto('/')
  await goTo(page, 'Settings')
  await pageLink(page, 'Look').click()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page).toHaveURL('/settings')
  // The arrow went back, so the list is not there twice.
  await page.goBack()
  await expect(page).toHaveURL('/')
  await goTo(page, 'Settings')
  await pageLink(page, 'About').click()
  await page.goBack()
  await expect(page).toHaveURL('/settings')
  await page.goBack()
  await expect(page).toHaveURL('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()

  // Arrived from outside: the arrow still opens the list.
  await page.goto('/settings/day')
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(pageList(page)).toBeVisible()
})

test('a wide window never shows the bare list', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only')
  await page.goto('/')
  await page.goto('/settings')
  await expect(page).toHaveURL('/settings/account')
  await expect(region(page, 'Account')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL('/')
  // At 768px the list is still beside the page. Below it, it isn't.
  await page.setViewportSize({ width: 768, height: 700 })
  await page.goto('/settings/look')
  await expect(pageList(page)).toBeVisible()
  await expect(region(page, 'Look')).toBeVisible()
  await page.setViewportSize({ width: 760, height: 700 })
  await expect(pageList(page)).toHaveCount(0)
})

test('the list says what is set now, and what needs a look', async ({ page, server }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/settings/look')
  await page.getByRole('radio', { name: 'Dark' }).check()
  if (!isWide(page)) await page.goto('/settings')
  await expect(pageLink(page, 'Look')).toContainText('Dark')
  await expect(pageLink(page, 'Your day')).toContainText('Ends at midnight')
  await expect(pageLink(page, 'Notifications')).toContainText('On')
  await expect(pageLink(page, 'Journal lock')).toContainText('Off')
  await expect(pageLink(page, 'About')).toContainText(app.version)

  // A change that can't be sent shows on the first line.
  server.down = true
  await openPage(page, 'Your day')
  await page.getByRole('radio', { name: 'Sunday' }).check()
  if (!isWide(page)) await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(pageLink(page, 'Account')).toContainText('1 change waiting')
  server.down = false
  server.refusing.add('profiles')
  await openPage(page, 'Account')
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect(page.getByText('1 change couldn’t sync')).toBeVisible()
  if (!isWide(page)) await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(pageLink(page, 'Account')).toContainText('1 couldn’t sync')
})

test('each theme has a picture of itself', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/settings/look')
  const root = page.locator('html')
  await page.getByRole('radio', { name: 'Dark' }).check()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  // The pictures keep their own colours, whatever the app is in.
  const colourOf = (theme: string) =>
    page
      .locator(`[data-preview="${theme}"]`)
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(await colourOf('light')).toBe('rgb(255, 255, 255)')
  expect(await colourOf('dark')).toBe('rgb(18, 17, 24)')
  await page.getByRole('radio', { name: 'Same as device' }).check()
  await expect(root).toHaveAttribute('data-theme', 'light')
  // Arrow keys choose too.
  await page.getByRole('radio', { name: 'Same as device' }).press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked()
})

test('your day is saved, synced, and still there after a restart', async ({ page, server, me }) => {
  await page.goto('/settings/day')
  const day = region(page, 'Your day')
  await expect(day.getByRole('radio', { name: 'Monday' })).toBeChecked()
  await expect(day).toContainText('A tick at 0:30 on Tuesday counts for Tuesday.')
  await day.getByRole('radio', { name: 'Sunday' }).check()
  await expect(day).toContainText('Sunday to Saturday')
  await day.getByRole('radio', { name: '2:00' }).check()
  await expect(day).toContainText('A tick at 1:30 on Tuesday still counts for Monday.')
  await expect.poll(() => profile(server, me)?.week_start).toBe('sunday')
  await expect.poll(() => profile(server, me)?.day_ends_at).toBe(120)
  await page.reload()
  await expect(day.getByRole('radio', { name: 'Sunday' })).toBeChecked()
  await expect(day.getByRole('radio', { name: '2:00' })).toBeChecked()
})

test('the name is saved on leaving the field, and synced', async ({ page, server, me }) => {
  await page.goto('/settings/account')
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('  Ìyá Adé 🌿 ')
  await name.press('Enter')
  await expect.poll(() => profile(server, me)?.display_name).toBe('Ìyá Adé 🌿')
  await name.fill('Adé')
  await name.blur()
  await expect.poll(() => profile(server, me)?.display_name).toBe('Adé')
  await page.reload()
  await expect(name).toHaveValue('Adé')
})

test('everything works without a connection, and syncs later', async ({
  page,
  server,
  me,
  context,
}) => {
  await page.goto('/settings')
  await expect(pageList(page)).toBeVisible()
  await page.waitForLoadState('networkidle')
  server.down = true
  await context.setOffline(true)
  for (const [, label] of PAGES) await openPage(page, label)
  await openPage(page, 'Your day')
  await page.getByRole('radio', { name: '3:00' }).check()
  await openPage(page, 'Areas')
  await page.getByRole('button', { name: 'New area' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Music')
  await page.getByRole('button', { name: 'Add area' }).click()
  await openPage(page, 'Your data')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  expect((await download).suggestedFilename()).toMatch(/^goalwren-.*\.json$/)
  await openPage(page, 'Account')
  await expect(page.getByRole('button', { name: 'Change password' })).toBeVisible()
  await page.getByRole('button', { name: 'Change password' }).click()
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(page.getByRole('alert')).toContainText('No connection')
  await page.keyboard.press('Escape')
  server.down = false
  await context.setOffline(false)
  await expect.poll(() => profile(server, me)?.day_ends_at).toBe(180)
})

test('the password changes with a code from the email', async ({ page, server, me }) => {
  await page.goto('/settings/account')
  await page.getByRole('button', { name: 'Change password' }).click()
  const sheet = page.getByRole('dialog', { name: 'Change password' })
  await sheet.getByRole('button', { name: 'Email me a code' }).click()
  await expect.poll(() => server.auth.emails.length).toBe(1)
  const code = server.auth.emails[0]?.code ?? ''
  await sheet.getByLabel('Code').fill('00000000')
  await sheet.getByRole('textbox', { name: 'New password' }).fill('a new password')
  await sheet.getByRole('button', { name: 'Save password' }).click()
  await expect(sheet.getByRole('alert')).toContainText('wrong or too old')
  await sheet.getByLabel('Code').fill(code)
  await sheet.getByRole('textbox', { name: 'New password' }).fill('short')
  await sheet.getByRole('button', { name: 'Save password' }).click()
  await expect(sheet.getByRole('alert')).toContainText('at least 8')
  await sheet.getByRole('textbox', { name: 'New password' }).fill('a new password')
  await sheet.getByRole('button', { name: 'Save password' }).click()
  await expect(page.getByText('Password changed')).toBeVisible()
  expect(me.password).toBe('a new password')
  // Still signed in.
  await expect(page.getByText(me.email)).toBeVisible()
  await expect(page.getByText('You were signed out.')).toHaveCount(0)
})

test('deleting the account asks for the email, then leaves nothing behind', async ({
  page,
  server,
  me,
}) => {
  await page.goto('/settings/account')
  await page.getByRole('button', { name: 'Delete account' }).click()
  const sheet = page.getByRole('dialog', { name: 'Delete your account?' })
  const confirm = sheet.getByRole('button', { name: 'Delete forever' })
  await expect(confirm).toHaveAttribute('aria-disabled', 'true')
  await sheet.getByLabel('Type your email to confirm').fill('someone@example.com')
  await sheet.getByLabel('Type your email to confirm').press('Enter')
  expect(server.gone).toBe(false)
  await sheet.getByLabel('Type your email to confirm').fill(me.email.toUpperCase())
  server.down = true
  await confirm.click()
  await expect(sheet.getByRole('alert')).toBeVisible()
  await expect(page.getByText(me.email).first()).toBeVisible()
  server.down = false
  await confirm.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
  expect(server.gone).toBe(true)
  expect(await page.evaluate(() => localStorage.getItem('goalwren.account'))).toBeNull()
})

test('about says the version, three lines on privacy and the licences', async ({ page }) => {
  await page.goto('/settings/about')
  await expect(page.getByText(`Goalwren ${app.version}`)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Privacy' }).getByRole('listitem')).toHaveCount(3)
  await page.getByRole('button', { name: 'Open-source licences' }).click()
  const licences = region(page, 'Licences')
  await expect(licences).toContainText('react - ')
  await expect(licences).toContainText('lucide-react')
  await expect(licences).toContainText('SIL OPEN FONT LICENSE')
})

test('fits a small phone and large text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  const tooWide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  for (const [width, size] of [
    [320, '100%'],
    [320, '200%'],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 700 })
    for (const path of ['', ...PAGES.map(([each]) => `/${each}`)]) {
      await page.goto(`/settings${path}`)
      await screenIsHere(page)
      await page.addStyleTag({ content: `html { font-size: ${size} }` })
      expect(await tooWide(), `${path} at ${width}, ${size}`).toBeLessThanOrEqual(0)
    }
  }
})

for (const theme of ['light', 'dark'] as const) {
  test(`every page has no automatic accessibility problems, ${theme}`, async ({ page }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await page.goto('/settings')
    await screenIsHere(page)
    expect(await problems(page), 'list').toEqual([])
    for (const [path, label] of PAGES) {
      await page.goto(`/settings/${path}`)
      await expect(region(page, label)).toBeVisible()
      expect(await problems(page), label).toEqual([])
    }
    await page.goto('/settings/account')
    await page.getByRole('button', { name: 'Change password' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await problems(page), 'password').toEqual([])
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Delete account' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await problems(page), 'delete').toEqual([])
    await page.goto('/settings/about')
    await page.getByRole('button', { name: 'Open-source licences' }).click()
    await expect(region(page, 'Licences')).toContainText('react')
    expect(await problems(page), 'licences').toEqual([])
  })
}
