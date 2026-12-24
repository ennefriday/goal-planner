import type { Page } from '@playwright/test'
import { goTo } from '../signed-in'
import { drag } from './hand'
import {
  area,
  day,
  daysAgo,
  expect,
  onDay,
  restart,
  savedDates,
  settled,
  TODAY,
  TOMORROW,
  task,
  test,
} from './open'

const line = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name: new RegExp(`^${name}`) })
const message = (page: Page) => page.getByRole('region', { name: /^Notifications/ })
const FRIDAY = daysAgo(-2)

const two = {
  plant: (server: Parameters<typeof task>[0], me: { id: string }) => {
    const career = area(server, me, 'career')
    task(server, me, { title: 'Call the bank', due: 0, time: '14:00', area: career })
    task(server, me, { title: 'Send the report', due: 0, area: career })
  },
}

for (const view of ['month', 'week']) {
  test(`a task is dragged to another day in the ${view}, and Undo brings it back`, async ({
    page,
    openCalendar,
    isMobile,
    server,
    me,
  }) => {
    await openCalendar(page, two, view === 'week' ? '/calendar?view=week' : '/calendar')
    const hint = page.getByText('Hold a task to move it to another day.')
    await expect(hint).toBeVisible({ visible: isMobile })
    const friday =
      view === 'week' && !isMobile
        ? page.getByRole('region', { name: /^Friday 25/ })
        : day(page, 'Friday 25')
    await expect(line(page, 'Call the bank')).toBeVisible()
    await settled(page)
    await drag(page, line(page, 'Call the bank'), friday, {
      isMobile,
      over: () => expect(page.getByText('To Friday')).toBeVisible(),
    })
    await expect(message(page).getByText('Moved to Friday')).toBeVisible()
    await expect(hint).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(friday).toHaveAccessibleName(/^Friday 25 December, 1 task due$/)
    await expect
      .poll(() => savedDates(server, me), { timeout: 15_000 })
      .toEqual({
        'Call the bank': FRIDAY,
        'Send the report': TODAY,
      })
    await message(page).getByRole('button', { name: 'Undo' }).click()
    await expect(friday).toHaveAccessibleName('Friday 25 December')
    await expect.poll(async () => (await onDay(page))[0]).toBe('Call the bank')
    await expect(page.getByRole('main').getByText('14:00')).toBeVisible()
    await restart(page)
    await expect(line(page, 'Call the bank')).toBeVisible()
  })
}

test('a day that has passed takes nothing, and neither does a place that is no day', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  await openCalendar(page, two)
  await settled(page)
  for (const target of [
    day(page, 'Monday 21'),
    page.getByRole('heading', { level: 1, name: 'Calendar' }),
  ]) {
    await drag(page, line(page, 'Call the bank'), target, {
      isMobile,
      over: () => expect(page.getByText('Drop it on a day')).toBeVisible(),
    })
    await expect(page.getByText('Drop it on a day')).toHaveCount(0)
    await expect(message(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
  }
  await expect.poll(() => onDay(page)).toHaveLength(2)
})

test('from far down a long day, a task still finds the days', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  await openCalendar(page, {
    plant: (server, me) => {
      for (let n = 0; n < 20; n++) {
        task(server, me, { title: `Task ${n}`, due: 0, time: `10:${n + 10}` })
      }
    },
  })
  await settled(page)
  // Far down on a phone: the days are out of sight by then.
  await drag(page, line(page, 'Task 17'), day(page, 'Tuesday 29'), {
    isMobile,
    over: async () => {
      await expect(page.getByText('To Tuesday')).toBeVisible()
      await expect(day(page, 'Tuesday 29')).toBeInViewport({ ratio: 0.9 })
    },
  })
  await expect(message(page).getByText('Moved to Tuesday')).toBeVisible()
})

test('a task that is lifted and let go stays where it is', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  test.skip(!isMobile, 'fingers only')
  await openCalendar(page, two)
  await settled(page)
  const box = await line(page, 'Call the bank').boundingBox()
  if (!box) throw new Error('not on the screen')
  const touch = await page.context().newCDPSession(page)
  const at = { x: box.x + 60, y: box.y + 20 }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
  await expect(page.getByText('Drop it on a day')).toBeVisible()
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.getByText('Drop it on a day')).toHaveCount(0)
  await expect.poll(() => onDay(page)).toHaveLength(2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a finger that moves at once scrolls, and moves no task', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  test.skip(!isMobile, 'fingers only')
  await openCalendar(page, {
    plant: (server, me) => {
      for (let n = 0; n < 20; n++) task(server, me, { title: `Task ${n}`, due: 0 })
    },
  })
  await settled(page)
  const first = page.getByRole('main').getByRole('button', { name: /^Task/ }).first()
  const box = await first.boundingBox()
  if (!box) throw new Error('not on the screen')
  const touch = await page.context().newCDPSession(page)
  await touch.send('Input.synthesizeScrollGesture', {
    x: box.x + 60,
    y: box.y + 20,
    yDistance: -300,
    speed: 1500,
  })
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  await expect(message(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect.poll(() => onDay(page)).toHaveLength(20)
})

test('a task moves with the keyboard alone', async ({
  page,
  openCalendar,
  isMobile,
  server,
  me,
}) => {
  test.skip(isMobile, 'a finger has the sheet')
  await openCalendar(page, two)
  const keys = page.keyboard
  const move = page.getByRole('button', { name: 'Move Call the bank' })
  await line(page, 'Call the bank').focus()
  await keys.press('Tab')
  await expect(move).toBeFocused()
  await keys.press('Enter')
  const note = page.getByRole('status').filter({ hasText: 'Enter moves' })
  await expect(note).toContainText('Wednesday 23 December')
  // Not to a day that has passed.
  await keys.press('ArrowLeft')
  await expect(note).toContainText('Wednesday 23 December')
  await keys.press('ArrowRight')
  await keys.press('ArrowRight')
  await expect(note).toContainText('Friday 25 December')
  await expect(day(page, 'Friday 25')).toHaveAttribute('data-look', 'target')
  await keys.press('Escape')
  await expect(note).toHaveCount(0)
  await expect(move).toBeFocused()
  await keys.press('Enter')
  await keys.press('ArrowRight')
  await keys.press('Enter')
  await expect(message(page).getByText('Moved to tomorrow')).toBeVisible()
  await expect
    .poll(() => savedDates(server, me)['Call the bank'], { timeout: 15_000 })
    .toBe(TOMORROW)
  await keys.press('F8')
  await keys.press('Enter')
  await expect(line(page, 'Call the bank')).toBeVisible()
  // The button can also be clicked, and then the day.
  await move.click()
  await day(page, 'Tuesday 29').click()
  await expect(message(page).getByText('Moved to Tuesday')).toBeVisible()
  await expect(page).toHaveURL(/\/calendar$/)
})

test('a new date in the sheet moves it too, with Undo', async ({ page, openCalendar }) => {
  await openCalendar(page, two)
  await line(page, 'Send the report').click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await sheet.getByRole('button', { name: /^Date/ }).click()
  await sheet.getByRole('radio', { name: 'Tomorrow' }).check()
  await expect(sheet.getByRole('button', { name: /^Date/ })).toContainText('Tomorrow')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(message(page).getByText('Moved to tomorrow')).toBeVisible()
  await expect.poll(() => onDay(page)).toEqual(['Call the bank'])
  await message(page).getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => onDay(page)).toEqual(['Call the bank', 'Send the report'])
})

test('Add makes a task for the chosen day', async ({
  page,
  openCalendar,
  isMobile,
  server,
  me,
}) => {
  await openCalendar(page, two, '/calendar?on=2026-12-28')
  await expect(page.getByText('Nothing planned.')).toBeVisible()
  const add = isMobile ? 'Add a task on Monday 28 December' : 'Add'
  await page
    .getByRole('main')
    .or(page.locator('body'))
    .last()
    .getByRole('button', { name: add, exact: true })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Add a task' })
  await expect(sheet.getByRole('button', { name: /^Date/ })).toContainText('Monday')
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Pay the rent')
  await sheet.getByRole('button', { name: 'Add task' }).click()
  await expect(line(page, 'Pay the rent')).toBeVisible()
  await expect(day(page, 'Monday 28')).toHaveAccessibleName(/1 task due/)
  await expect
    .poll(() => savedDates(server, me)['Pay the rent'], { timeout: 15_000 })
    .toBe('2026-12-28')
  await goTo(page, 'Today')
  await expect(page.getByRole('main').getByText('Pay the rent')).toHaveCount(0)
})
