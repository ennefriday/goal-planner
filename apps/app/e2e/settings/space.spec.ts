import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { expect, goTo, test } from '../signed-in'
import { openPage, pageLink } from './open'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const space = (page: Page) => page.getByRole('region', { name: 'Space' })
const synced = (page: Page) =>
  page.waitForResponse((answer) => answer.url().endsWith('/rpc/account_room'))

const notes = 'Something long about it. '.repeat(400)

/** A task that is worth deleting, and one that is already in the trash. */
function fill(server: FakeSupabase, me: { id: string }, share: number) {
  server.save(me, 'tasks', { title: 'Old plans', notes })
  const deleted = server.save(me, 'tasks', { title: 'Notes from the move', notes })
  server.save(me, 'tasks', { deleted_at: new Date().toISOString() }, deleted)
  server.fill(me, share)
}
const titles = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()]
    .filter(({ table }) => table === 'tasks')
    .map(({ row }) => row.title)

async function addTask(page: Page, title: string) {
  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await page.getByRole('dialog', { name: 'Add a task' }).getByLabel('Name').fill(title)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(title)).toBeVisible()
}

test('with plenty of room nothing is said about it', async ({ page, server, me }) => {
  fill(server, me, 0.79)
  const asked = synced(page)
  await page.goto('/settings/data')
  await asked
  await expect(page.getByText('Notes from the move')).toBeVisible()
  await expect(space(page)).toHaveCount(0)
  await expect(button(page, 'Empty trash')).toHaveCount(0)
})

test('nearly full: Your data says so, and emptying the trash makes room', async ({
  page,
  server,
  me,
}) => {
  fill(server, me, 0.84)
  await page.goto('/settings/data')
  await expect(space(page)).toContainText('Delete what you don’t need, then empty the trash.')
  await expect(space(page).getByRole('progressbar')).toHaveAttribute('aria-valuetext', '84% full')

  // Without a connection it stays as it was.
  server.down = true
  await button(page, 'Empty trash').click()
  const sheet = page.getByRole('alertdialog', { name: 'Empty the trash?' })
  await expect(sheet).toContainText('1 item goes for good, on every device.')
  await sheet.getByRole('button', { name: 'Empty trash' }).click()
  await expect(page.getByText('Couldn’t empty the trash. Check your connection.')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText('Notes from the move')).toBeVisible()

  server.down = false
  await button(page, 'Empty trash').click()
  await sheet.getByRole('button', { name: 'Empty trash' }).click()
  await expect(page.getByText('Trash emptied')).toBeVisible()
  await expect(page.getByText('Nothing in the trash.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Trash' })).toBeFocused()
  await expect(space(page)).toHaveCount(0)
  expect(titles(server, me)).toEqual(['Old plans', undefined])
})

test('full: new things wait here, with one quiet notice, and go once there is room', async ({
  page,
  server,
  me,
}) => {
  fill(server, me, 1.01)
  await page.goto('/goals/tasks')
  await addTask(page, 'Call home')
  await addTask(page, 'Buy shoes')
  await goTo(page, 'Settings')
  await expect(pageLink(page, 'Account')).toContainText(/\d changes waiting/)
  await expect(pageLink(page, 'Your data')).toContainText('Full')
  await openPage(page, 'Account')
  await expect(page.getByText('Your account is full.')).toHaveCount(1)
  await expect(page.getByText('couldn’t sync')).toHaveCount(0)
  expect(titles(server, me)).not.toContain('Call home')

  // Leaving now would lose them, and says what is in the way.
  await button(page, 'Sign out').click()
  await button(page, 'Sync, then sign out').click()
  await expect(page.getByRole('dialog')).toContainText('Your account is full.')
  await button(page, 'Close').click()

  await page.getByRole('link', { name: 'Make room' }).click()
  await expect(space(page)).toContainText('New things stay on this device until there is room.')
  await button(page, 'Empty trash').click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Empty trash' }).click()
  await expect(page.getByText('Trash emptied')).toBeVisible()
  await expect.poll(() => titles(server, me)).toContain('Call home')
  expect(titles(server, me)).toContain('Buy shoes')
  await openPage(page, 'Account')
  await expect(page.getByText('Your account is full.')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Account' })).toContainText('Nothing')
})

for (const theme of ['light', 'dark'] as const) {
  test(`a full account is accessible and fits, ${theme}`, async ({
    page,
    server,
    me,
    isMobile,
  }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    const size = page.viewportSize() ?? { width: 0, height: 0 }
    await page.setViewportSize({ width: size.width, height: 1100 })
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual(
        [],
      )
      if (process.env.SHOTS) {
        const kind = isMobile ? 'phone' : 'desktop'
        await page.screenshot({ path: `${process.env.SHOTS}/space-${name}-${kind}-${theme}.png` })
      }
    }
    fill(server, me, 0.84)
    await page.goto('/settings/data')
    await expect(space(page)).toContainText('84% full')
    await check('nearly')
    await button(page, 'Empty trash').click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await check('sure')
    await button(page, 'Cancel').click()

    // Restoring something small is allowed. What it adds to the history has to wait.
    server.fill(me, 1.01)
    await button(page, 'Restore Notes from the move').click()
    await expect(space(page)).toContainText('New things stay on this device')
    server.save(me, 'tasks', { deleted_at: new Date().toISOString() }, oldPlans(server, me))
    await openPage(page, 'Account')
    await expect(page.getByText('Your account is full.')).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'Restored' })).toHaveCount(0, {
      timeout: 15_000,
    })
    await check('account')
    await openPage(page, 'Your data')
    await check('full')
    if (!isMobile) return
    await page.goto('/settings')
    await expect(pageLink(page, 'Your data')).toContainText('Full')
    await check('list')
    for (const path of ['', '/account', '/data']) {
      await page.goto(`/settings${path}`)
      await expect(page.getByText(/Your account is full|Space|Your data/).first()).toBeVisible()
      await page.setViewportSize({ width: 320, height: 700 })
      await page.addStyleTag({ content: 'html { font-size: 200% }' })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    }
  })
}

const oldPlans = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()].find(({ row }) => row.title === 'Old plans')?.row.id
