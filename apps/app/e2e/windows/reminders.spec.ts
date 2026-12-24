import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { habitId, onToday } from '../habits/open'
import { rowsOf } from '../phone'
import { openPage } from '../settings/open'
import { expect, restart, savedTasks, settled, TODAY, test } from '../tasks/open'
import { clickWhenItComes, onWindows, planned, shown, wait } from './computer'

// It is Wednesday 23 December 2026, 10:00 in Lagos.
const PATH = '/settings/reminders'
const section = (page: Page) => page.getByRole('region', { name: 'Notifications', exact: true })
const here = (page: Page) =>
  section(page).getByRole('switch', { name: 'Remind me on this computer' })
const read = { id: habitId(1), name: 'Read', times: ['18:00'] }
const FIRST = '12-23 18:00 Read: It’s time.'
/** An Android phone of the same account, last used this many days ago. */
const daysAgoAt = (days: number) =>
  new Date(Date.parse(`${TODAY}T08:00:00Z`) - days * 86_400_000).toISOString()

test.describe('reminders on a computer', () => {
  test.beforeEach(({ page }) => onWindows(page))

  test('come from Windows, for the same seven days as on a phone', async ({ page, openApp }) => {
    await openApp(page, [read])
    await expect.poll(() => planned(page)).toContain(FIRST)
    const all = await planned(page)
    expect(all).toContain('12-23 18:15 Read: Still open today.')
    expect(all.at(-1)).toBe('12-29 20:00 Reminders are paused: Until you open Goalwren.')
    // Ticked, its reminders of today go.
    await onToday(page, 'Read').click()
    await expect.poll(() => planned(page)).not.toContain(FIRST)
    expect(await planned(page)).toContain('12-24 18:00 Read: It’s time.')
  })

  test('a click opens the right place, also with the app closed', async ({ page, openTasks }) => {
    await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    await clickWhenItComes(page, 'Call Ada')
    const sheet = page.getByRole('dialog', { name: 'Task' })
    await expect(sheet.getByRole('textbox').first()).toHaveValue('Call Ada')
  })

  test('Done and Snooze work', async ({ page, openTasks, server, me }) => {
    const tasks = [
      { title: 'Call Ada', due: 0, time: '15:00' },
      { title: 'Buy milk', due: 0, time: '16:00' },
    ]
    await openTasks(page, tasks, '/')
    await clickWhenItComes(page, 'Call Ada', 'done')
    await expect.poll(() => savedTasks(server, me)).toEqual(['Buy milk todo', 'Call Ada done'])
    await clickWhenItComes(page, 'Buy milk', 'snooze')
    await expect
      .poll(() => planned(page))
      .toContain('12-23 16:11 Buy milk: Snoozed earlier. Still open.')
  })

  test('an address that someone made up does nothing', async ({ page, openTasks, server, me }) => {
    await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    await expect.poll(() => planned(page)).not.toEqual([])
    await page.evaluate(() => window.computer.tap('done', 'f'.repeat(32)))
    // The real one does, so the first was heard and refused.
    const { key } = await wait(page, 'Call Ada')
    expect(savedTasks(server, me)).toEqual(['Call Ada todo'])
    await page.evaluate((key) => window.computer.tap('done', key), key)
    await expect.poll(() => savedTasks(server, me)).toEqual(['Call Ada done'])
  })

  test('one that was ticked leaves the notification centre', async ({ page, openApp }) => {
    await openApp(page, [read])
    await expect.poll(() => planned(page)).toContain(FIRST)
    await wait(page, 'Read')
    expect(await shown(page)).toEqual(['Read'])
    await onToday(page, 'Read').click()
    await expect.poll(() => shown(page)).toEqual([])
  })

  test('signing out removes everything', async ({ page, openApp }) => {
    await openApp(page, [read], '/settings/account')
    await expect.poll(() => planned(page)).toContain(FIRST)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
    expect(await planned(page)).toEqual([])
    expect(
      await page.evaluate(() => [
        localStorage.getItem('goalwren.computer-reminders'),
        localStorage.getItem('goalwren.remind-here'),
      ]),
    ).toEqual([null, '{}'])
  })
})

test.describe('the switch for this computer', () => {
  test('waits for a first reminder, and is on from then', async ({ page, openApp, server, me }) => {
    await onWindows(page)
    await openApp(page, [], PATH)
    await expect(here(page)).not.toBeChecked()
    await expect(section(page)).toContainText('From your first reminder on')
    expect(await planned(page)).toEqual([])
    // It comes from another device, such as an iPhone.
    server.save(me, 'tasks', {
      title: 'Call Ada',
      status: 'todo',
      due_date: TODAY,
      due_time: '15:00',
    })
    await restart(page)
    await expect(here(page)).toBeChecked()
    await expect(section(page)).toContainText('Also while Goalwren is closed')
    await expect.poll(() => planned(page)).toContain('12-23 15:00 Call Ada: It’s time.')
  })

  test('is off next to an Android phone, until it is switched on', async ({
    page,
    openApp,
    server,
    me,
  }) => {
    server.save(me, 'devices', { platform: 'android', last_seen_at: daysAgoAt(3) })
    await onWindows(page)
    await openApp(page, [read], PATH)
    await expect(here(page)).not.toBeChecked()
    await expect(section(page)).toContainText('Your phone already does')
    await expect(section(page).getByRole('button', { name: /test|arriving/ })).toHaveCount(0)
    expect(await planned(page)).toEqual([])

    await here(page).click()
    await expect.poll(() => planned(page)).toContain(FIRST)
    await restart(page)
    await expect(here(page)).toBeChecked()
    await here(page).click()
    await expect.poll(() => planned(page)).toEqual([])
    await restart(page)
    await expect(here(page)).not.toBeChecked()
    // The choice is this computer's own.
    const rows = [...server.data.account(me.id).rows.values()]
    expect(rows.filter(({ table }) => table === 'notification_settings')).toEqual([])
  })

  test('a phone that was away for long doesn’t count', async ({ page, openApp, server, me }) => {
    server.save(me, 'devices', { platform: 'android', last_seen_at: daysAgoAt(30) })
    await onWindows(page)
    await openApp(page, [read], PATH)
    await expect(here(page)).toBeChecked()
  })

  test('says when Windows blocks it, and leads there', async ({ page, openApp }) => {
    await onWindows(page, { allowed: false })
    await openApp(page, [read], PATH)
    await expect(section(page)).toContainText('Blocked in Windows.')
    expect(await planned(page)).toEqual([])
    await section(page).getByRole('button', { name: 'Open Windows settings' }).click()
    await expect
      .poll(() => page.evaluate(() => window.computer.calls))
      .toContain('reminders_settings')
    await page.evaluate(() => {
      window.computer.allow()
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(section(page)).not.toContainText('Blocked')
    await expect.poll(() => planned(page)).toContain(FIRST)
  })

  test('a test arrives, and its Done is seen', async ({ page, openApp }) => {
    await onWindows(page)
    await openApp(page, [read], PATH)
    await section(page).getByRole('button', { name: 'Send a test' }).click()
    await section(page).getByRole('button', { name: 'Send a test reminder' }).click()
    await expect(section(page)).toContainText('Arrives at 10:01')
    await clickWhenItComes(page, 'Test reminder', 'done')
    await section(page).getByRole('button', { name: 'Send a test' }).click()
    await expect(section(page).getByRole('list', { name: 'Test reminders' })).toContainText(
      'Done at 10:02',
    )
  })

  test('goes away with the main switch', async ({ page, openApp }) => {
    await onWindows(page)
    await openApp(page, [read], PATH)
    await expect.poll(() => planned(page)).toContain(FIRST)
    await section(page).getByRole('switch', { name: 'All notifications' }).click()
    await expect(here(page)).toHaveCount(0)
    await expect.poll(() => planned(page)).toEqual([])
    expect(await rowsOf(page, 'notification_settings')).toMatchObject([
      { type: 'all', enabled: false },
    ])
  })

  test('isn’t there in a browser', async ({ page, openApp }) => {
    await openApp(page, [], '/settings/look')
    await openPage(page, 'Notifications')
    await expect(here(page)).toHaveCount(0)
  })
})

test('fits a small window and large text', async ({ page, openApp }) => {
  await onWindows(page, { allowed: false, update: '0.2.0' })
  await openApp(page, [read], PATH)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await expect(section(page)).toContainText('Blocked in Windows.')
  const tooWide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(await tooWide()).toBeLessThanOrEqual(0)
  await openPage(page, 'About')
  await expect(page.getByText('A new version is ready')).toBeVisible({ timeout: 8000 })
  expect(await tooWide()).toBeLessThanOrEqual(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no automatic accessibility problems, ${colorScheme}`, async ({ page, openApp }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 2000 })
    await onWindows(page, { allowed: false })
    await openApp(page, [read], PATH)
    await expect(section(page)).toContainText('Blocked in Windows.')
    await settled(page)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  })
}
