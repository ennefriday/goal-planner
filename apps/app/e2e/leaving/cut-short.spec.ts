import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { onAndroid } from '../phone'
import { expect, signedOutTest as test } from '../signed-in'
import { endAfterEachStep } from './cut-short'

// Ends and opens the app some twenty times.
test.setTimeout(120_000)
// Each takes long, and one screen size says as much as the other.
test.beforeEach(({ isMobile }, info) => {
  const wants = info.title === 'on a phone'
  test.skip(isMobile !== wants, 'Runs with the other screen size')
})

/** Up to the question about a change that only this device has. */
async function withUnsent(page: Page, server: FakeSupabase) {
  server.down = true
  await page.getByLabel('Name').fill('Ada')
  await page.getByLabel('Name').press('Enter')
  await expect(page.getByText('1 change', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  return page.getByRole('button', { name: /^Sign out and delete/ })
}
/** Up to "Delete forever". The server deletes first, so the app can also end between that and this device. */
async function toDelete(page: Page) {
  await page.getByRole('button', { name: 'Delete account' }).click()
  const sheet = page.getByRole('dialog', { name: 'Delete your account?' })
  await sheet.getByRole('textbox', { name: 'Your password' }).fill('secret words')
  return sheet.getByRole('button', { name: 'Delete forever' })
}

test.describe('signing out that is cut short leaves the journal locked, or nothing at all', () => {
  test('on a phone', async ({ browser }) => {
    const prepare = (page: Page) => onAndroid(page, { pushToken: 'address-1' })
    const { signedOut, locked } = await endAfterEachStep({ browser, prepare })
    expect(locked).toBeGreaterThan(0)
    expect(signedOut).toBeGreaterThan(8)
  })

  test('without a connection, and with a change that was never sent', async ({ browser }) => {
    const { signedOut, locked } = await endAfterEachStep({ browser, upTo: withUnsent })
    expect(locked).toBeGreaterThan(0)
    expect(signedOut).toBeGreaterThan(8)
  })

  test('deleting the account', async ({ browser }) => {
    const { signedOut, locked } = await endAfterEachStep({ browser, upTo: toDelete })
    expect(locked).toBeGreaterThan(0)
    expect(signedOut).toBeGreaterThan(8)
  })
})
