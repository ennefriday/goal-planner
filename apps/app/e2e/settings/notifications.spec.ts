import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { habitId, openForm, restart, settled, test } from '../habits/open'
import { onAndroid, rowsOf } from '../phone'
import { plannedFirst } from '../reminders/open'
import { expect } from '../signed-in'
import { openPage } from './open'

const PATH = '/settings/reminders'
const section = (page: Page) => page.getByRole('region', { name: 'Notifications', exact: true })
const toggle = (page: Page, name: string) => section(page).getByRole('switch', { name })
const time = (page: Page, label: string) => section(page).getByLabel(label, { exact: true })
/** Waits until a setting is on the device, not only on the screen. */
const saved = (page: Page, setting: Record<string, unknown>) =>
  expect
    .poll(() => rowsOf(page, 'notification_settings'))
    .toContainEqual(expect.objectContaining(setting))

test('in a browser everything can be set, for the phone', async ({ page, openApp }) => {
  await openApp(page, [], PATH)
  await expect(section(page)).toContainText('They come on your Android phone')
  const types = section(page).getByRole('list', { name: 'What comes' })
  expect(
    await types
      .getByRole('switch')
      .evaluateAll((all) => all.map((each) => each.getAttribute('aria-label'))),
  ).toEqual([
    'Habits and routines',
    'Tasks',
    'Morning',
    'Deadlines',
    'Evening check-in',
    'Weekly review',
  ])
  // Permission, the test and the help are about a phone.
  await expect(section(page).getByRole('button', { name: /Allow|test|arriving/ })).toHaveCount(0)

  await time(page, 'Morning time').fill('06:30')
  await toggle(page, 'Tasks').click()
  await time(page, 'Weekly review time').fill('17:15')
  await saved(page, { type: 'morning', time: '06:30' })
  await saved(page, { type: 'tasks', enabled: false })
  await saved(page, { type: 'review', time: '17:15' })
  await restart(page)
  await expect(time(page, 'Morning time')).toHaveValue('06:30')
  await expect(toggle(page, 'Tasks')).not.toBeChecked()
  await expect(time(page, 'Weekly review time')).toHaveValue('17:15')
})

test('a time goes with its switch, and deadlines keep the morning’s', async ({ page, openApp }) => {
  await openApp(page, [], PATH)
  await expect(time(page, 'Deadlines time')).toHaveCount(0)
  await expect(section(page)).toContainText('With the morning one')
  await toggle(page, 'Morning').click()
  await expect(time(page, 'Morning time')).toHaveCount(0)
  await time(page, 'Deadlines time').fill('09:10')
  await saved(page, { type: 'morning', enabled: false, time: '09:10' })
  await toggle(page, 'Morning').click()
  await expect(time(page, 'Morning time')).toHaveValue('09:10')
  await expect(time(page, 'Deadlines time')).toHaveCount(0)

  const options = section(page).getByRole('button', { name: 'Habit options' })
  await options.click()
  await expect(options).toHaveAttribute('aria-expanded', 'true')
  await expect(time(page, 'Time for habits without one')).toBeVisible()
  await toggle(page, 'Habits and routines').click()
  await expect(options).toHaveCount(0)
  await expect(time(page, 'Time for habits without one')).toBeHidden()
})

test('the main switch hides the rest and forgets nothing', async ({ page, openApp }) => {
  await openApp(page, [], PATH)
  await toggle(page, 'Evening check-in').click()
  await toggle(page, 'All notifications').click()
  await expect(section(page).getByRole('switch')).toHaveCount(1)
  await saved(page, { type: 'all', enabled: false })
  await toggle(page, 'All notifications').click()
  await expect(toggle(page, 'Evening check-in')).not.toBeChecked()
  await expect(toggle(page, 'Morning')).toBeChecked()
})

test('quiet hours come back with the user’s own times', async ({ page, openApp }) => {
  await openApp(page, [], PATH)
  await expect(toggle(page, 'Quiet hours')).not.toBeChecked()
  await toggle(page, 'Quiet hours').click()
  await expect(time(page, 'Quiet from')).toHaveValue('22:00')
  await expect(time(page, 'Quiet until')).toHaveValue('07:00')
  await time(page, 'Quiet from').fill('21:30')
  await time(page, 'Quiet until').fill('06:15')
  await saved(page, { type: 'all', quietFrom: '21:30', quietTo: '06:15' })
  await toggle(page, 'Quiet hours').click()
  await expect(time(page, 'Quiet from')).toHaveCount(0)
  await saved(page, { type: 'all', quietFrom: null, quietTo: null })
  await toggle(page, 'Quiet hours').click()
  await expect(time(page, 'Quiet from')).toHaveValue('21:30')
  await saved(page, { type: 'all', quietFrom: '21:30', quietTo: '06:15' })

  // The same time twice is not a stretch of time.
  await time(page, 'Quiet until').fill('21:30')
  await expect(section(page).getByRole('alert')).toHaveText('Choose two different times.')
  await saved(page, { type: 'all', quietFrom: '21:30', quietTo: '06:15' })
  await time(page, 'Quiet until').fill('08:30')
  await expect(section(page).getByRole('alert')).toHaveCount(0)
  await saved(page, { type: 'all', quietFrom: '21:30', quietTo: '08:30' })
  // The morning one would now come in them.
  await expect(
    section(page)
      .getByRole('listitem')
      .filter({ hasText: /^Morning/ }),
  ).toContainText('In your quiet hours. It will come at 8:30.')
})

test('a type that is off in the phone’s own settings says so', async ({ page, openApp }) => {
  await onAndroid(page, { silenced: ['evening', 'reminders'] })
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  // The phone knows the types once something was set.
  await plannedFirst(page).toHaveLength(1)
  await page.goto(PATH)
  const line = (name: RegExp) => section(page).getByRole('listitem').filter({ hasText: name })
  await expect(line(/^Evening/)).toContainText('Off in your phone’s settings')
  await expect(line(/^Habits/)).toContainText('Off in your phone’s settings')
  await expect(line(/^Tasks/)).toContainText('When they’re due')
  await toggle(page, 'Evening check-in').click()
  await expect(line(/^Evening/)).not.toContainText('phone’s settings')
})

test('a choice that can’t be saved is taken back, with a message', async ({ page, openApp }) => {
  await openApp(page, [], PATH)
  await expect(toggle(page, 'Morning')).toBeChecked()
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
    console.error = () => {}
  })
  await toggle(page, 'Morning').click()
  await expect(page.getByText('That couldn’t be saved. Try again.')).toBeVisible()
  await expect(toggle(page, 'Morning')).toBeChecked()
})

test('works without a connection, and syncs later', async ({
  page,
  openApp,
  context,
  server,
  me,
}) => {
  await openApp(page, [], '/settings/look')
  await page.waitForLoadState('networkidle')
  server.down = true
  await context.setOffline(true)
  await openPage(page, 'Notifications')
  await time(page, 'Evening check-in time').fill('21:00')
  await toggle(page, 'Quiet hours').click()
  await saved(page, { type: 'evening', time: '21:00' })
  await saved(page, { type: 'all', quietFrom: '22:00' })
  server.down = false
  await context.setOffline(false)
  const rows = () =>
    [...server.data.account(me.id).rows.values()]
      .filter(({ table }) => table === 'notification_settings')
      .map(({ row }) => row)
  await expect.poll(rows).toContainEqual(expect.objectContaining({ type: 'evening' }))
  await expect
    .poll(rows)
    .toContainEqual(expect.objectContaining({ type: 'all', quiet_from: '22:00' }))
})

test('the forms of habits and routines say when a time is in the quiet hours', async ({
  page,
  openApp,
}) => {
  const said = 'In your quiet hours. It will come at 7:00.'
  await openApp(page, [], PATH)
  await toggle(page, 'Quiet hours').click()
  await saved(page, { type: 'all', quietFrom: '22:00' })

  await page.goto('/habits')
  const habit = await openForm(page)
  await habit.getByRole('button', { name: /^Time/ }).click()
  await habit.getByRole('button', { name: 'Add a time' }).click()
  const field = habit.getByLabel('Time', { exact: true })
  await field.fill('06:59')
  await expect(field).toHaveAccessibleDescription(said)
  await field.fill('07:00')
  await expect(habit).not.toContainText('quiet hours')

  await page.goto('/routines')
  await page.getByRole('button', { name: 'Start empty' }).click()
  const routine = page.getByRole('dialog', { name: 'Add a routine' })
  await routine.getByRole('button', { name: /^Time/ }).click()
  await routine.getByRole('button', { name: 'Add a time' }).click()
  await routine.getByLabel('Time', { exact: true }).fill('22:00')
  await expect(routine).toContainText(said)

  // Without habit reminders nothing comes at 7:00 either, so nothing is said.
  await page.goto(PATH)
  await toggle(page, 'Habits and routines').click()
  await saved(page, { type: 'habits', enabled: false })
  await page.goto('/habits')
  await openForm(page)
  await habit.getByRole('button', { name: /^Time/ }).click()
  await habit.getByRole('button', { name: 'Add a time' }).click()
  await field.fill('06:00')
  await expect(habit).not.toContainText('quiet hours')
})

for (const theme of ['light', 'dark'] as const) {
  test(`has no automatic accessibility problems, ${theme}`, async ({ page, openApp }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 2000 })
    await openApp(page, [], PATH)
    await toggle(page, 'Morning').click()
    await toggle(page, 'Quiet hours').click()
    await time(page, 'Quiet until').fill('22:00')
    await section(page).getByRole('button', { name: 'Habit options' }).click()
    await settled(page)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  })
}
