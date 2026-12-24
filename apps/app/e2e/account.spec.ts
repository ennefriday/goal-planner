import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import type { FakeSupabase } from './fake-supabase'
import { openPage } from './settings/open'
import { expect, goTo, signIn, test, welcomed } from './signed-in'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const waiting = (page: Page) =>
  page.getByRole('region', { name: 'Account' }).getByText(/^(Nothing|\d+ changes?)$/)

/** A task in the trash. Restoring it is a change that this device makes. */
function deletedTask(server: FakeSupabase, me: { id: string }, name: string) {
  const id = server.save(me, 'tasks', { title: name })
  server.save(me, 'tasks', { deleted_at: new Date().toISOString() }, id)
  return id
}
const rowOf = (server: FakeSupabase, me: { id: string }, id: string) =>
  server.data.account(me.id).get('tasks', id)

/** From the next page on there is no connection, and the device knows it. */
async function goOffline(page: Page, server: FakeSupabase) {
  server.down = true
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }),
  )
}

test('the first download shows real progress, then Today', async ({ page, server, me }) => {
  for (let n = 0; n < 5; n++) deletedTask(server, me, `Task ${n}`)
  server.down = true
  await page.goto('/')
  await expect(title(page, 'Getting your things')).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('It goes on by itself.')).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  // Nothing has to be tapped once the connection is back.
  server.down = false
  await expect(title(page, 'Today')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
})

test('after signing in the app opens offline at once, also when the session is old', async ({
  page,
  server,
  me,
}) => {
  await page.goto('/')
  await expect(title(page, 'Today')).toBeVisible()
  server.auth.tokenLife = -60
  await signIn(page, server, me)
  await goOffline(page, server)
  await page.goto('/settings/account')
  await expect(page.getByRole('region', { name: 'Account' })).toBeVisible({ timeout: 2000 })
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await expect(page.getByText('You were signed out')).toHaveCount(0)
  await button(page, 'Sync now').click()
  await expect(page.getByText('Your changes are safe here')).toBeVisible({ timeout: 40_000 })
})

test('the marks for syncing and offline move nothing', async ({ page, server, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/settings/account')
  await expect(waiting(page)).toHaveText('Nothing')
  const heading = page.getByRole('heading', { name: 'Account' })
  const before = await heading.boundingBox()
  let answer = () => {}
  server.hold = new Promise<void>((done) => {
    answer = done
  })
  await button(page, 'Sync now').click()
  await expect(page.getByText('Syncing', { exact: true })).toBeVisible()
  expect(await heading.boundingBox()).toEqual(before)
  server.hold = undefined
  answer()
  await expect(page.getByText('Syncing', { exact: true })).toHaveCount(0)
  await context.setOffline(true)
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  expect(await heading.boundingBox()).toEqual(before)
  // Another screen shows it at once, without blinking.
  await page.getByRole('link', { name: 'Goals' }).click()
  await expect(page.getByText('Offline', { exact: true })).toBeVisible({ timeout: 300 })
  await context.setOffline(false)
  await expect(page.getByText('Offline', { exact: true })).toHaveCount(0)
})

test('screens that were not opened before still open without a connection', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(title(page, 'Today')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  for (const name of ['Goals', 'Habits', 'Journal', 'Progress', 'Settings']) {
    await goTo(page, name)
    await expect(title(page, name)).toBeVisible()
  }
})

test('a session that is over asks to sign in again, and loses nothing', async ({
  page,
  server,
  me,
}) => {
  const task = deletedTask(server, me, 'Call home')
  await page.goto('/settings/data')
  await expect(button(page, 'Restore Call home')).toBeVisible()
  server.auth.revoke(me)
  await button(page, 'Restore Call home').click()
  await expect(page.getByText('You were signed out.')).toBeVisible()
  // Everything still works meanwhile.
  await page.getByRole('link', { name: 'Goals' }).click()
  await expect(title(page, 'Goals')).toBeVisible()

  server.auth.addUser('other@example.com', 'other words')
  await button(page, 'Sign in').click()
  await expect(title(page, 'Sign in again')).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue(me.email)
  await expect(page.getByLabel('Email')).not.toBeEditable()
  await page.getByRole('textbox', { name: 'Password' }).fill('secret words')
  await button(page, 'Sign in').click()
  await expect(title(page, 'Goals')).toBeVisible()
  await expect(page.getByText('You were signed out.')).toHaveCount(0)
  await expect.poll(() => rowOf(server, me, task)?.deleted_at).toBeNull()
})

test('signing out clears this device, and the next person starts with nothing', async ({
  page,
  server,
  me,
}) => {
  deletedTask(server, me, 'Mine')
  await page.goto('/settings/data')
  await expect(page.getByText('Mine')).toBeVisible()
  await openPage(page, 'Account')
  await button(page, 'Sign out').click()
  await expect(title(page, 'Goalwren')).toBeVisible()
  await expect(page).toHaveURL('/')
  const left = await page.evaluate(async () => [
    (await indexedDB.databases()).map(({ name }) => name),
    localStorage.getItem('goalwren.account'),
    localStorage.getItem('goalwren.session'),
  ])
  expect(left).toEqual([[], null, null])

  welcomed(server, server.auth.addUser('other@example.com', 'other words'))
  await button(page, 'Use email').click()
  await page.getByLabel('Email').fill('other@example.com')
  await page.getByRole('textbox', { name: 'Password' }).fill('other words')
  await button(page, 'Sign in').click()
  await expect(title(page, 'Today')).toBeVisible()
  await page.goto('/settings/account')
  await expect(page.getByText('other@example.com')).toBeVisible()
  await openPage(page, 'Your data')
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
})

test('signing out with unsent changes warns first', async ({ page, server, me }) => {
  const task = deletedTask(server, me, 'Call home')
  const lost = deletedTask(server, me, 'Lost')
  await page.goto('/settings/data')
  await expect(button(page, 'Restore Call home')).toBeVisible()
  server.down = true
  await button(page, 'Restore Call home').click()
  await openPage(page, 'Account')
  await expect(waiting(page)).toHaveText('2 changes')
  await button(page, 'Sign out').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('2 changes aren’t saved to your account')
  await button(page, 'Sync, then sign out').click()
  await expect(sheet).toContainText('Not everything could sync.')
  await button(page, 'Close').click()
  await expect(page.getByRole('region', { name: 'Account' })).toBeVisible()

  await button(page, 'Sign out').click()
  server.down = false
  await button(page, 'Sync, then sign out').click()
  await expect(title(page, 'Goalwren')).toBeVisible()
  expect(rowOf(server, me, task)?.deleted_at).toBeNull()

  await signIn(page, server, me)
  await page.goto('/settings/data')
  await expect(button(page, 'Restore Lost')).toBeVisible()
  server.down = true
  await button(page, 'Restore Lost').click()
  await openPage(page, 'Account')
  await expect(waiting(page)).toHaveText('2 changes')
  await button(page, 'Sign out').click()
  await button(page, 'Sign out and delete them').click()
  await expect(title(page, 'Goalwren')).toBeVisible()
  expect(rowOf(server, me, lost)?.deleted_at).not.toBeNull()
})

test('a refused change can be tried again or discarded', async ({ page, server, me }) => {
  const task = deletedTask(server, me, 'Call home')
  await page.goto('/settings/data')
  await expect(button(page, 'Restore Call home')).toBeVisible()
  server.refusing.add('tasks')
  await button(page, 'Restore Call home').click()
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
  await openPage(page, 'Account')
  await expect(page.getByText('1 change couldn’t sync')).toBeVisible()
  await expect(page.getByText('Call home (task)')).toBeVisible()
  await button(page, 'Retry this change').click()
  await expect(page.getByText('Still couldn’t sync')).toBeVisible()

  await button(page, 'Discard the change to Call home (task)').click()
  await expect(page.getByRole('alertdialog')).toContainText('goes back to how it is saved')
  await button(page, 'Discard change').click()
  await expect(page.getByText('1 change couldn’t sync')).toHaveCount(0)
  // Back where the server has it.
  await openPage(page, 'Your data')
  await expect(button(page, 'Restore Call home')).toBeVisible()

  server.refusing.clear()
  await button(page, 'Restore Call home').click()
  await expect.poll(() => rowOf(server, me, task)?.deleted_at).toBeNull()
  await openPage(page, 'Account')
  await expect(waiting(page)).toHaveText('Nothing')
})

test('restoring from the trash', async ({ page, server, me }) => {
  const goal = server.save(me, 'goals', { title: 'Run 10 km' })
  const old = new Date(Date.now() - 20.5 * 86_400_000).toISOString()
  // As if it was deleted twenty days ago.
  const row = server.data.account(me.id).get('goals', goal)
  Object.assign(row ?? {}, { deleted_at: old })
  await page.goto('/settings/data')
  await expect(page.getByText('Goal · 10 days left')).toBeVisible()
  await button(page, 'Restore Run 10 km').click()
  await expect(page.getByText('Restored Run 10 km')).toBeVisible()
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Trash' })).toBeFocused()
  await expect.poll(() => server.data.account(me.id).get('goals', goal)?.deleted_at).toBeNull()
})

test('an account that was deleted can be cleared from this device', async ({
  page,
  server,
  me,
}) => {
  await page.goto('/settings/account')
  await expect(waiting(page)).toHaveText('Nothing')
  server.gone = true
  await button(page, 'Sync now').click()
  await expect(page.getByText('This account was deleted.')).toBeVisible()
  await expect(page.getByText(me.email)).toBeVisible()
  await button(page, 'Clear this device').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear this device' }).click()
  await expect(title(page, 'Goalwren')).toBeVisible()
})

test('signing out in one tab closes the other', async ({ page, server, me, context }) => {
  await page.goto('/')
  await expect(title(page, 'Today')).toBeVisible()
  const other = await context.newPage()
  await server.serve(other)
  await other.goto('/settings/account')
  await expect(other.getByText(me.email)).toBeVisible()
  await button(other, 'Sign out').click()
  await expect(title(other, 'Goalwren')).toBeVisible()
  await expect(title(page, 'Goalwren')).toBeVisible()
  // And signing in opens both.
  await button(other, 'Use email').click()
  await other.getByLabel('Email').fill(me.email)
  await other.getByRole('textbox', { name: 'Password' }).fill('secret words')
  await button(other, 'Sign in').click()
  await expect(title(other, 'Today')).toBeVisible()
  await expect(title(page, 'Today')).toBeVisible()
})

test('a newer version in another tab reloads this one', async ({ page, me }) => {
  await page.goto('/')
  await expect(title(page, 'Today')).toBeVisible()
  await page.evaluate(() => Object.assign(window, { old: true }))
  // The page may reload before this answers, which is what the test waits for next.
  await page
    .evaluate(async (name) => {
      const [{ version = 0 } = {}] = await indexedDB.databases()
      const request = indexedDB.open(name, version + 10)
      await new Promise((done) => {
        request.onsuccess = done
      })
      request.result.close()
    }, `goalwren-${me.id}`)
    .catch(() => {})
  await page.waitForFunction(() => !('old' in window))
  await expect(title(page, 'Today')).toBeVisible()
})

for (const theme of ['light', 'dark'] as const) {
  test(`settings with every state are accessible, ${theme}`, async ({ page, server, me }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      )
    }
    deletedTask(server, me, 'Call home')
    deletedTask(server, me, 'Buy shoes')
    await page.goto('/settings/data')
    await expect(button(page, 'Restore Call home')).toBeVisible()
    await check()
    server.refusing.add('tasks')
    await button(page, 'Restore Call home').click()
    await openPage(page, 'Account')
    await expect(page.getByText('1 change couldn’t sync')).toBeVisible()
    server.auth.revoke(me)
    await button(page, 'Sync now').click()
    await expect(page.getByText('You were signed out.')).toBeVisible()
    await check()
    await button(page, 'Sign out').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await check()
  })
}
