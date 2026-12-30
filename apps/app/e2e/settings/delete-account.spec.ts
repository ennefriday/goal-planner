import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from '../signed-in'

const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Delete your account?' })
const passwordOf = (page: Page) => sheetOf(page).getByRole('textbox', { name: 'Your password' })
const forever = (page: Page) => sheetOf(page).getByRole('button', { name: 'Delete forever' })
const byCode = (page: Page) =>
  sheetOf(page).getByRole('button', { name: 'Email me a code instead' })
const welcome = (page: Page) => page.getByRole('heading', { level: 1, name: 'Goalwren' })
const accountHere = (page: Page) => page.evaluate(() => localStorage.getItem('goalwren.account'))

async function open(page: Page) {
  await page.goto('/settings/account')
  await page.getByRole('button', { name: 'Delete account' }).click()
  await expect(sheetOf(page)).toBeVisible()
}

test('it takes the password, and then nothing is left', async ({ page, server }) => {
  await open(page)
  await forever(page).click()
  await expect(sheetOf(page).getByRole('alert')).toHaveText('That isn’t your password.')
  await expect(passwordOf(page)).toBeFocused()
  await passwordOf(page).fill('wrong words')
  await passwordOf(page).press('Enter')
  await expect(sheetOf(page).getByRole('alert')).toHaveText('That isn’t your password.')
  expect(server.auth.asked.filter((what) => what.endsWith('password'))).toHaveLength(1)
  expect(server.gone).toBe(false)

  await passwordOf(page).fill('secret words')
  await forever(page).click()
  await expect(welcome(page)).toBeVisible()
  expect(server.gone).toBe(true)
  expect(await accountHere(page)).toBeNull()
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0)
})

test('a code from an email does it too, also after closing halfway', async ({
  page,
  server,
  me,
}) => {
  await open(page)
  await byCode(page).click()
  const code = sheetOf(page).getByLabel('Code')
  await expect(code).toBeFocused()
  await expect(sheetOf(page)).toContainText(`We sent a code to ${me.email}`)
  expect(server.auth.emails).toHaveLength(1)
  // It never comes: another one, or the password after all.
  await expect(sheetOf(page).getByRole('button', { name: /^Send again in/ })).toBeVisible()
  await sheetOf(page).getByRole('button', { name: 'Use your password' }).click()
  await expect(passwordOf(page)).toBeFocused()

  await sheetOf(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheetOf(page)).toHaveCount(0)
  expect(server.gone).toBe(false)
  await page.getByRole('button', { name: 'Delete account' }).click()
  await byCode(page).click()
  await expect(code).toBeVisible()
  // The first one still works, so no second email is asked for.
  expect(server.auth.emails).toHaveLength(1)

  await code.fill('00000000')
  await forever(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('wrong or too old')
  await code.fill(server.auth.emails[0]?.code ?? '')
  await forever(page).click()
  await expect(welcome(page)).toBeVisible()
  expect(server.gone).toBe(true)
})

test('without a connection nothing is lost, and a code need not be typed twice', async ({
  page,
  server,
}) => {
  await open(page)
  server.down = true
  await passwordOf(page).fill('secret words')
  await forever(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('No connection.')
  await byCode(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('No connection.')
  await expect(passwordOf(page)).toBeVisible()
  server.down = false
  await byCode(page).click()
  await sheetOf(page)
    .getByLabel('Code')
    .fill(server.auth.emails[0]?.code ?? '')

  // The connection goes right after the code was checked.
  const handle = server.auth.handle.bind(server.auth)
  server.auth.handle = (request) => {
    const answer = handle(request)
    server.down = request.url.includes('/verify')
    return answer
  }
  await forever(page).click()
  await expect(sheetOf(page)).toContainText('We know it’s you now.')
  await expect(sheetOf(page).getByRole('alert')).toContainText('No connection.')
  await expect(forever(page)).toBeFocused()
  expect(await accountHere(page)).not.toBeNull()
  expect(server.gone).toBe(false)
  server.auth.handle = handle
  server.down = false
  await forever(page).click()
  await expect(welcome(page)).toBeVisible()
  expect(server.gone).toBe(true)
})

test('too many tries, and a proof that is too old', async ({ page, server }) => {
  await open(page)
  server.auth.failNext(429, 'over_request_rate_limit')
  await passwordOf(page).fill('secret words')
  await forever(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('Too many tries.')
  server.auth.failNext(429, 'over_email_send_rate_limit')
  await byCode(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('Too many tries.')

  server.auth.signedInJustNow = () => false
  await forever(page).click()
  await expect(sheetOf(page).getByRole('alert')).toContainText('Confirm once more')
  await expect(passwordOf(page)).toBeVisible()
  expect(server.gone).toBe(false)
  expect(await accountHere(page)).not.toBeNull()
})

test('closing the sheet while the password is checked means no', async ({ page, server }) => {
  await open(page)
  await passwordOf(page).fill('secret words')
  let answer = () => {}
  const held = new Promise<void>((done) => {
    answer = done
  })
  await page.route(/grant_type=password/, async (route) => {
    await held
    await route.fallback()
  })
  await forever(page).click()
  await sheetOf(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheetOf(page)).toHaveCount(0)
  // Open again, for something else. That doesn't bring the old yes back.
  await page.getByRole('button', { name: 'Delete account' }).click()
  const checked = page.waitForResponse(/grant_type=password/)
  answer()
  await checked
  await expect(passwordOf(page)).toHaveValue('')
  await page.waitForTimeout(500)
  expect(server.gone).toBe(false)
  await expect(sheetOf(page)).toBeVisible()
})

for (const theme of ['light', 'dark'] as const) {
  test(`every step is accessible and fits, ${theme}`, async ({ page, server, isMobile }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      )
      if (process.env.SHOTS) {
        const kind = isMobile ? 'phone' : 'desktop'
        await page.screenshot({ path: `${process.env.SHOTS}/delete-${name}-${kind}-${theme}.png` })
      }
      if (!isMobile) return
      const size = page.viewportSize()
      await page.setViewportSize({ width: 320, height: 700 })
      await page.addStyleTag({ content: 'html { font-size: 200% }' }).then(async (style) => {
        const sheet = await sheetOf(page).evaluate((node) => node.scrollWidth - node.clientWidth)
        expect(sheet).toBeLessThanOrEqual(0)
        await style.evaluate((node) => (node as Element).remove())
      })
      if (size) await page.setViewportSize(size)
    }
    await open(page)
    await check('password')
    await passwordOf(page).fill('wrong words')
    await forever(page).click()
    await expect(sheetOf(page).getByRole('alert')).toBeVisible()
    await check('wrong')
    await byCode(page).click()
    await expect(sheetOf(page).getByLabel('Code')).toBeVisible()
    await check('code')
    await sheetOf(page)
      .getByLabel('Code')
      .fill(server.auth.emails[0]?.code ?? '')
    const handle = server.auth.handle.bind(server.auth)
    server.auth.handle = (request) => {
      const answer = handle(request)
      server.down = true
      return answer
    }
    await forever(page).click()
    await expect(sheetOf(page)).toContainText('We know it’s you now.')
    await check('offline')
  })
}
