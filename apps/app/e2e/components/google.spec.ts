import type { Page } from '@playwright/test'
import { openPage } from '../settings/open'
import { expect, signedOutTest as test, welcomed } from '../signed-in'

/**
 * There is no Google Cloud project yet, so the built app offers no Google sign-in. The development server hands
 * out each file by itself, which lets a test fill in a client id. It also runs every effect twice.
 */
async function withClientId(page: Page) {
  await page.route('**/packages/platform/src/config.ts*', async (route) => {
    const answer = await route.fetch()
    const code = await answer.text()
    expect(code).toContain('GOOGLE_CLIENT_ID = ')
    await route.fulfill({
      response: answer,
      body: code.replace(/GOOGLE_CLIENT_ID = [^;\n]*/, 'GOOGLE_CLIENT_ID = "test-client"'),
    })
  })
}

test('Google on the web: to Google and back', async ({ page, server }) => {
  const me = server.auth.addUser('me@gmail.com', '')
  welcomed(server, me)
  await withClientId(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()

  // Google's page: the user picks an account, and comes back to the address the app gave.
  let asked = new URL('https://none')
  await page.route('**/auth/v1/authorize?**', async (route) => {
    asked = new URL(route.request().url())
    const back = `${asked.searchParams.get('redirect_to')}?code=${me.id}`
    await route.fulfill({ contentType: 'text/html', body: `<script>location='${back}'</script>` })
  })
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  expect(asked.searchParams.get('provider')).toBe('google')
  expect(asked.searchParams.get('code_challenge_method')).toBe('s256')
  await expect(page).toHaveURL('/')
})

test('Google on the web: saying no', async ({ page }) => {
  await withClientId(page)
  await page.goto('/?error=access_denied&error_description=User+denied')
  await expect(page.getByRole('alert')).toHaveText('Google sign-in didn’t finish. Try again.')
  await expect(page).toHaveURL('/')
})

test('signing in and out works while every effect runs twice', async ({ page, server }) => {
  welcomed(server, server.auth.addUser('me@example.com', 'secret words'))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/settings/data')
  await page.getByRole('button', { name: 'Use email' }).click()
  await page.getByLabel('Email').fill('me@example.com')
  await page.getByRole('textbox', { name: 'Password' }).fill('secret words')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
  await openPage(page, 'Account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
  expect(errors).toEqual([])
})
