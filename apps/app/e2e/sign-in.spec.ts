import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { openPage } from './settings/open'
import { expect, goTo, signedOutTest as test, welcomed } from './signed-in'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const password = (page: Page) => page.getByRole('textbox', { name: 'Password' })
const code = (page: Page) => page.getByRole('textbox', { name: 'Code' })

async function useEmail(page: Page) {
  await page.goto('/')
  await expect(title(page, 'Goalwren')).toBeVisible()
  await button(page, 'Use email').click()
}

test('creating an account with a code from the email', async ({ page, server }) => {
  await useEmail(page)
  // Nothing of the app is offered to someone who is signed out, and nothing that isn't set up yet.
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(button(page, 'Continue with Google')).toHaveCount(0)
  await button(page, 'New here? Create an account').click()
  await page.getByLabel('Email').fill('new@example')
  await password(page).fill('long enough')
  await button(page, 'Create account').click()
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription('Check the email address.')
  await expect(page.getByLabel('Email')).toBeFocused()

  await page.getByLabel('Email').fill('new@example.com')
  await password(page).fill('short')
  await button(page, 'Create account').click()
  await expect(password(page)).toHaveAccessibleDescription('Use at least 8 characters.')
  expect(server.auth.asked).toEqual([])
  await password(page).fill('long enough')
  await button(page, 'Create account').click()

  await expect(title(page, 'Check your email')).toBeVisible()
  await expect(button(page, 'Send again in 60 s')).toHaveAttribute('aria-disabled', 'true')
  await code(page).fill('00000000')
  await button(page, 'Confirm').click()
  await expect(code(page)).toHaveAccessibleDescription(/wrong or too old/)
  await expect(code(page)).toBeFocused()

  // The phone closed the app while the user was reading the email.
  await page.reload()
  await expect(title(page, 'Check your email')).toBeVisible()
  const { to, code: sent } = server.auth.emails.at(-1) ?? { to: '', code: '' }
  expect(to).toBe('new@example.com')
  await code(page).pressSequentially(`${sent.slice(0, 4)} ${sent.slice(4)}`)
  await page.keyboard.press('Enter')
  // A new account begins with the welcome.
  await expect(title(page, 'What do you want more of?')).toBeVisible()
  await button(page, 'Not now').click()
  await expect(title(page, 'Today')).toBeVisible()
  await goTo(page, 'Settings')
  await openPage(page, 'Account')
  await expect(page.getByText('new@example.com')).toBeVisible()
})

test('an address that has an account looks like any other, and is told what helps', async ({
  page,
  server,
}) => {
  server.auth.addUser('known@example.com', 'secret words')
  await useEmail(page)
  await button(page, 'New here? Create an account').click()
  await page.getByLabel('Email').fill('known@example.com')
  await password(page).fill('long enough')
  await button(page, 'Create account').click()
  await expect(page.getByText('unless it already has an account')).toBeVisible()
  expect(server.auth.emails).toEqual([])
  await button(page, 'I already have an account').click()
  await expect(title(page, 'Sign in')).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue('known@example.com')
})

test('when no code comes, a reset is one tap away with the address filled in', async ({
  page,
  server,
}) => {
  server.auth.addUser('known@example.com', 'secret words')
  await useEmail(page)
  await button(page, 'New here? Create an account').click()
  await page.getByLabel('Email').fill('known@example.com')
  await password(page).fill('long enough')
  await button(page, 'Create account').click()
  await button(page, 'No code? Reset password').click()
  await expect(title(page, 'Reset password')).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue('known@example.com')
  await button(page, 'Send code').click()
  await expect.poll(() => server.auth.emails.length).toBe(1)
})

test('a new code can be asked for after a minute', async ({ page, server }) => {
  await page.clock.install()
  await useEmail(page)
  await button(page, 'New here? Create an account').click()
  await page.getByLabel('Email').fill('new@example.com')
  await password(page).fill('long enough')
  await button(page, 'Create account').click()
  await expect(title(page, 'Check your email')).toBeVisible()
  await page.clock.runFor(61_000)
  await button(page, 'Send again').click()
  await expect(page.getByText('Only the newest one works.')).toBeVisible()
  expect(server.auth.emails).toHaveLength(2)
  await expect(button(page, 'Send again')).toHaveCount(0)
})

test('signing in, after a wrong password and a lost connection', async ({ page, server }) => {
  welcomed(server, server.auth.addUser('me@example.com', 'secret words'))
  await useEmail(page)
  await expect(page.getByLabel('Email')).toHaveAttribute('autocomplete', 'username')
  await expect(password(page)).toHaveAttribute('autocomplete', 'current-password')
  await page.getByLabel('Email').fill(' me@example.com ')
  await password(page).fill('secret wrds')
  await button(page, 'Sign in').click()
  await expect(password(page)).toHaveAccessibleDescription('That email and password don’t match.')

  await button(page, 'Show password').click()
  await expect(password(page)).toHaveAttribute('type', 'text')
  await password(page).fill('secret words')
  server.down = true
  await button(page, 'Sign in').click()
  await expect(page.getByRole('alert')).toHaveText(/No connection/)
  server.down = false
  server.auth.failNext(429, 'over_request_rate_limit')
  await button(page, 'Sign in').click()
  await expect(page.getByRole('alert')).toHaveText(/Too many tries/)
  await button(page, 'Sign in').click()
  await expect(title(page, 'Today')).toBeVisible()
})

test('resetting a password', async ({ page, server }) => {
  const me = server.auth.addUser('me@example.com', 'forgotten')
  welcomed(server, me)
  await useEmail(page)
  await page.getByLabel('Email').fill('me@example.com')
  await button(page, 'Reset password').click()
  await expect(page.getByLabel('Email')).toHaveValue('me@example.com')
  await button(page, 'Send code').click()
  await expect(page.getByText('If me@example.com has an account')).toBeVisible()

  await code(page).fill(server.auth.emails[0]?.code ?? '')
  const chosen = page.getByRole('textbox', { name: 'New password' })
  await expect(chosen).toHaveAttribute('autocomplete', 'new-password')
  await chosen.fill('short')
  await button(page, 'Save and sign in').click()
  await expect(chosen).toHaveAccessibleDescription('Use at least 8 characters.')
  await chosen.fill('remembered now')
  await button(page, 'Save and sign in').click()
  await expect(title(page, 'Today')).toBeVisible()
  expect(me.password).toBe('remembered now')
})

test('a reset says the same for an address without an account', async ({ page, server }) => {
  await useEmail(page)
  await button(page, 'Reset password').click()
  await page.getByLabel('Email').fill('nobody@example.com')
  await button(page, 'Send code').click()
  await expect(page.getByText('If nobody@example.com has an account')).toBeVisible()
  expect(server.auth.emails).toEqual([])
})

test('the back button goes one step back, not out of the app', async ({ page }) => {
  await useEmail(page)
  await button(page, 'Reset password').click()
  await expect(title(page, 'Reset password')).toBeVisible()
  await page.goBack()
  await expect(title(page, 'Sign in')).toBeVisible()
  await page.goBack()
  await expect(title(page, 'Goalwren')).toBeVisible()
})

test('without a connection it says what is needed', async ({ page, context }) => {
  await page.goto('/')
  await context.setOffline(true)
  await expect(page.getByText('Signing in needs an internet connection.')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Signing in needs an internet connection.')).toHaveCount(0)
})

for (const theme of ['light', 'dark'] as const) {
  test(`every step is accessible, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    const check = async (name: string) => {
      await expect(title(page, name)).toBeVisible()
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      )
      const small = await page.locator('button, input:not([hidden])').evaluateAll((nodes) =>
        nodes
          .map((node) => ({ name: node.textContent, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 44 || box.height < 44)
          .map(({ name }) => name),
      )
      expect(small).toEqual([])
    }
    await page.goto('/')
    await check('Goalwren')
    await button(page, 'Use email').click()
    await button(page, 'Sign in').click()
    await check('Sign in')
    await button(page, 'New here? Create an account').click()
    await page.getByLabel('Email').fill('new@example.com')
    await password(page).fill('long enough')
    await button(page, 'Create account').click()
    await button(page, 'Confirm').click()
    await check('Check your email')
    await button(page, 'I already have an account').click()
    await button(page, 'Reset password').click()
    await check('Reset password')
    await button(page, 'Send code').click()
    await button(page, 'Save and sign in').click()
    await check('Choose a new password')
  })
}

test('fits a small phone with large text', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 320, height: 640 })
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await width()).toBe(320)
  await button(page, 'Use email').click()
  expect(await width()).toBe(320)
  await button(page, 'New here? Create an account').click()
  await page.getByLabel('Email').fill('a.very.long.address.indeed@example.com')
  await password(page).fill('long enough')
  await button(page, 'Create account').click()
  await expect(title(page, 'Check your email')).toBeVisible()
  expect(await width()).toBe(320)
})
