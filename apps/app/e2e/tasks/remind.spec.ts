import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { onAndroid, rowsOf } from '../phone'
import { planned } from '../reminders/open'
import { daysAgo, expect, openTask, part, restart, row, settled, TOMORROW, test } from './open'

const newSheet = (page: Page) => page.getByRole('dialog', { name: 'Add a task' })
const close = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
const choice = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
/** The names of the choices, in order. */
const choices = (page: Page) =>
  page.getByRole('group', { name: 'Remind me' }).locator('label').allTextContents()
const line = (page: Page) => part(page, 'Remind me')
/** What is stored for the only task. */
const stored = (page: Page, task: Record<string, unknown>) =>
  expect.poll(async () => (await rowsOf(page, 'tasks'))[0]).toMatchObject(task)

async function setNotifications(page: Page, name: string, saved: Record<string, unknown>) {
  await page.goto('/settings/reminders')
  await page.getByRole('switch', { name }).click()
  await expect
    .poll(() => rowsOf(page, 'notification_settings'))
    .toContainEqual(expect.objectContaining(saved))
  await page.goto('/goals/tasks')
}

test('a task with a time reminds then, or a while before', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Call', due: 2, time: '09:00' }])
  await openTask(page, 'Call')
  await expect(line(page)).toContainText('Friday, 9:00')
  await line(page).click()
  expect(await choices(page)).toEqual([
    'At its time',
    '10 minutes before',
    '1 hour before',
    '1 day before',
    'Pick a time',
    'Off',
  ])
  await expect(choice(page, 'At its time')).toBeChecked()
  await choice(page, '10 minutes before').check()
  await expect(line(page)).toContainText('Friday, 8:50')
  await stored(page, { remind: '10m' })
  await choice(page, '1 day before').check()
  await expect(line(page)).toContainText('Tomorrow, 9:00')
  await stored(page, { remind: '1d' })
  // The row says nothing extra.
  await close(page)
  await expect(row(page, 'Call')).toHaveText(/^CallFriday, 9:00$/)
  await restart(page)
  await openTask(page, 'Call')
  await expect(line(page)).toContainText('Tomorrow, 9:00')
  await line(page).click()
  await choice(page, 'Off').check()
  await expect(line(page)).toContainText('Off')
  await stored(page, { remind: 'off' })
})

test('without a time it comes with the morning ones, without a date not by itself', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [{ title: 'Pay', due: 1 }])
  await openTask(page, 'Pay')
  await expect(line(page)).toContainText('Tomorrow, 8:00')
  await line(page).click()
  expect(await choices(page)).toEqual(['With the morning ones', 'Pick a time', 'Off'])
  await part(page, 'Date').click()
  await choice(page, 'No date').check()
  await expect(line(page)).toContainText('Off')
  expect(await choices(page)).toEqual(['Pick a time', 'Off'])
  await expect(choice(page, 'Off')).toBeChecked()
  await choice(page, 'Pick a time').check()
  await page.getByLabel('Reminder date').fill(TOMORROW)
  await page.getByLabel('Reminder time').fill('18:30')
  await expect(line(page)).toContainText('Tomorrow, 18:30')
  await stored(page, { remind: 'chosen', reminderAt: `${TOMORROW}T17:30:00.000Z` })
})

test('a new date or time never leaves a reminder that makes no sense', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [{ title: 'Call', due: 2, time: '09:00' }])
  await openTask(page, 'Call')
  await line(page).click()
  await choice(page, '1 hour before').check()
  await part(page, 'Date').click()
  await page.getByRole('button', { name: 'Remove the time' }).click()
  await expect(choice(page, 'With the morning ones')).toBeChecked()
  await expect(line(page)).toContainText('Friday, 8:00')
  await stored(page, { dueTime: null, remind: null })

  await page.getByLabel('Time', { exact: true }).fill('15:00')
  await choice(page, '1 day before').check()
  await stored(page, { remind: '1d' })
  // Yesterday is over, so it comes at its time.
  await choice(page, 'Today').check()
  await expect(choice(page, 'At its time')).toBeChecked()
  expect(await choices(page)).not.toContain('1 day before')
  await expect(line(page)).toContainText('Today, 15:00')
  await stored(page, { remind: null })

  // A chosen moment moves with the task.
  await choice(page, 'Pick a time').check()
  await page.getByLabel('Reminder time').fill('14:20')
  await stored(page, { remind: 'chosen', reminderAt: `${daysAgo(0)}T13:20:00.000Z` })
  await choice(page, 'Tomorrow').check()
  await expect(line(page)).toContainText('Tomorrow, 14:20')
  await stored(page, { dueDate: TOMORROW, reminderAt: `${TOMORROW}T13:20:00.000Z` })
})

test('a reminder in the past is refused, but an old one can stay', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  await openTasks(page, [{ title: 'Call', due: 1, time: '09:00' }])
  const passed = 'That time has passed. Choose a later one.'
  await openTask(page, 'Call')
  await line(page).click()
  await choice(page, 'Pick a time').check()
  await stored(page, { remind: 'chosen' })
  await page.getByLabel('Reminder date').fill(daysAgo(3))
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(passed)
  await page.getByLabel('Reminder date').fill(TOMORROW)
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0)
  await page.getByLabel('Reminder time').fill('07:45')
  await stored(page, { reminderAt: `${TOMORROW}T06:45:00.000Z` })
  await close(page)

  server.save(me, 'tasks', {
    title: 'Old',
    remind: 'chosen',
    reminder_at: `${daysAgo(5)}T08:00:00Z`,
  })
  await restart(page)
  await openTask(page, 'Old')
  await expect(line(page)).toContainText('Already passed')
  await line(page).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0)
  await page.getByRole('dialog').getByLabel('Name').fill('Older')
  await close(page)
  await expect(row(page, 'Older')).toBeVisible()

  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await newSheet(page).getByLabel('Name').fill('New')
  await line(page).click()
  await choice(page, 'Pick a time').check()
  await page.getByLabel('Reminder date').fill(daysAgo(3))
  await expect(newSheet(page).getByRole('alert')).toHaveText(passed)
  await newSheet(page).getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByLabel('Reminder time')).toBeFocused()
  await page.getByLabel('Reminder date').fill(TOMORROW)
  await newSheet(page).getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('saving asks for permission only when something would remind', async ({ page, openTasks }) => {
  await onAndroid(page, { display: 'prompt' })
  await openTasks(page)
  const asked = () =>
    page.evaluate(() => window.phone.calls.filter((call) => call === 'requestPermissions').length)
  const add = async (name: string, more = async () => {}) => {
    await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
    await newSheet(page).getByLabel('Name').fill(name)
    await more()
    await newSheet(page).getByRole('button', { name: 'Add task' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(row(page, name)).toBeVisible()
  }
  await add('Some day')
  expect(await asked()).toBe(0)
  const soon = async () => {
    await part(page, 'Date').click()
    await choice(page, 'Tomorrow').check()
    await page.getByLabel('Time', { exact: true }).fill('09:00')
  }
  await add('Call', soon)
  await expect.poll(asked).toBe(1)
  await expect.poll(() => planned(page)).toContain('12-24 09:00 tasks Call: It’s time.')
  await add('Call again', soon)
  expect(await asked()).toBe(1)
})

test('it says when it waits for the end of the quiet hours', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Early', due: 1, time: '05:30' }])
  await setNotifications(page, 'Quiet hours', { type: 'all', quietFrom: '22:00' })
  await openTask(page, 'Early')
  await expect(line(page)).toContainText('Tomorrow, 7:00')
  await line(page).click()
  const said = page.getByText('In your quiet hours. It will come at 7:00.')
  await expect(said).toBeVisible()
  await part(page, 'Date').click()
  await page.getByLabel('Time', { exact: true }).fill('09:00')
  await expect(said).toHaveCount(0)
})

test('it says when tasks are switched off, and leads to the settings', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [{ title: 'Call', due: 1, time: '09:00' }])
  await setNotifications(page, 'Tasks', { type: 'tasks', enabled: false })
  await openTask(page, 'Call')
  await expect(line(page)).toContainText('Off in Settings')
  await line(page).click()
  await expect(page.getByRole('dialog')).toContainText('Task notifications are off.')
  await page.getByRole('link', { name: 'Open settings' }).click()
  await expect(page).toHaveURL('/settings/reminders')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL('/goals/tasks')

  // A half-typed task isn't lost without asking.
  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await newSheet(page).getByLabel('Name').fill('Half')
  await part(page, 'Date').click()
  await choice(page, 'Tomorrow').check()
  await page.getByLabel('Time', { exact: true }).fill('09:00')
  await line(page).click()
  await page.getByRole('link', { name: 'Open settings' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Leave this task?' })
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await expect(newSheet(page).getByLabel('Name')).toHaveValue('Half')
  await expect(ask).toHaveCount(0)
  await page.getByRole('link', { name: 'Open settings' }).click()
  await ask.getByRole('button', { name: 'Discard task' }).click()
  await expect(page).toHaveURL('/settings/reminders')
})

test('works without a connection', async ({ page, openTasks, context, server, me }) => {
  await openTasks(page, [{ title: 'Call', due: 1, time: '09:00' }])
  await page.waitForLoadState('networkidle')
  // The sheet's code comes a moment after the screen.
  await openTask(page, 'Call')
  server.down = true
  await context.setOffline(true)
  await line(page).click()
  await choice(page, '1 hour before').check()
  await expect(line(page)).toContainText('Tomorrow, 8:00')
  await stored(page, { remind: '1h' })
  server.down = false
  await context.setOffline(false)
  await expect
    .poll(() =>
      [...server.data.account(me.id).rows.values()]
        .filter(({ table }) => table === 'tasks')
        .map(({ row: { remind } }) => remind),
    )
    .toEqual(['1h'])
})

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems, ${theme}`, async ({ page, openTasks }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1800 })
    await openTasks(page, [{ title: 'Call', due: 1, time: '09:00' }])
    const problems = async () => {
      await settled(page)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
    }
    await openTask(page, 'Call')
    await line(page).click()
    await choice(page, 'Pick a time').check()
    await page.getByLabel('Reminder date').fill(daysAgo(3))
    expect(await problems()).toEqual([])
    await setNotifications(page, 'Tasks', { type: 'tasks', enabled: false })
    await openTask(page, 'Call')
    await line(page).click()
    await expect(page.getByRole('link', { name: 'Open settings' })).toBeVisible()
    expect(await problems()).toEqual([])
  })
}

test('fits a small phone and large text', async ({ page, openTasks, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await openTasks(page, [{ title: 'Call', due: 1, time: '09:00' }])
  for (const size of ['100%', '200%']) {
    await page.setViewportSize({ width: 320, height: 700 })
    await page.goto('/goals/tasks')
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    const sheet = await openTask(page, 'Call')
    await line(page).click()
    await choice(page, 'Pick a time').check()
    expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth), size).toBe(0)
  }
})
