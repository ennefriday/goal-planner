import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import { plantCheckIn } from '../check-in/open'
import type { FakeSupabase } from '../fake-supabase'
import { goalId } from '../goals/open'
import { habitId } from '../habits/open'
import { onAndroid, rowsOf } from '../phone'
import { daysAgo, expect, savedTasks, TODAY, test } from '../tasks/open'
import { planned, plannedFirst, tapWhenItComes } from './open'

// It is Wednesday 23 December 2026, 9:00 in Lagos.
test.beforeEach(({ page }) => onAndroid(page))

const today = (page: Page) => page.getByRole('heading', { level: 1, name: 'Today' })
const taskSheet = (page: Page) => page.getByRole('dialog', { name: 'Task' })
type Account = { server: FakeSupabase; me: { id: string } }
const set = ({ server, me }: Account, type: string, change: object) => {
  const id = fixedId('notification_settings', me.id, type)
  server.save(me, 'notification_settings', { type, enabled: true, ...change }, id)
}

test.describe('a task', () => {
  test('reminds once at its time, and a tap opens it', async ({ page, openTasks }) => {
    await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    await plannedFirst(page).toEqual(['12-23 15:00 tasks Call Ada: It’s time.'])
    expect((await planned(page)).filter((line) => line.includes('Call Ada'))).toHaveLength(1)

    await tapWhenItComes(page, 'Call Ada')
    await expect(taskSheet(page)).toBeVisible()
    await expect(taskSheet(page).getByRole('textbox').first()).toHaveValue('Call Ada')
    // Closed, it stays closed.
    await page.keyboard.press('Escape')
    await expect(taskSheet(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/goals\/tasks$/)
  })

  test('is done from its notification, on the day of the tap', async ({
    page,
    openTasks,
    server,
    me,
  }) => {
    await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    await tapWhenItComes(page, 'Call Ada', 'done')
    await expect.poll(() => savedTasks(server, me)).toEqual(['Call Ada done'])
    expect(await rowsOf(page, 'tasks')).toMatchObject([{ completedDay: TODAY }])
    await expect(taskSheet(page)).toHaveCount(0)
  })

  test('works also after another app has handed over a tap that makes no sense', async ({
    page,
    openTasks,
    server,
    me,
  }) => {
    const ids = await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    const slot = { type: 'task', id: ids['Call Ada'], day: 'garbage', time: '15:00' }
    for (const [id, extra] of [
      { at: `${TODAY}T08:00:00.000Z`, slots: [slot] },
      { at: 'garbage', slots: [{ ...slot, day: TODAY }] },
    ].entries()) {
      const notification = { id, title: 'x', body: '', extra }
      await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'done', notification })
    }
    // Longer than a tap needs.
    await page.waitForTimeout(500)
    expect(savedTasks(server, me)).toEqual(['Call Ada todo'])
    await tapWhenItComes(page, 'Call Ada', 'done')
    await expect.poll(() => savedTasks(server, me)).toEqual(['Call Ada done'])
  })

  test('snoozes for ten minutes', async ({ page, openTasks }) => {
    await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    await tapWhenItComes(page, 'Call Ada', 'snooze')
    await plannedFirst(page).toEqual(['12-23 15:11 tasks Call Ada: Snoozed earlier. Still open.'])
  })

  test('says so when it was deleted meanwhile', async ({ page, openTasks, server, me }) => {
    const ids = await openTasks(page, [{ title: 'Call Ada', due: 0, time: '15:00' }], '/')
    const slots = [{ type: 'task', id: ids['Call Ada'], day: TODAY, time: '15:00' }]
    const extra = { at: `${TODAY}T14:00:00.000Z`, slots, exact: true }
    const notification = { id: 5, title: 'Call Ada', body: '', extra }
    server.save(me, 'tasks', { deleted_at: `${TODAY}T07:00:00Z` }, ids['Call Ada'])
    await page.reload()
    await expect.poll(async () => (await rowsOf(page, 'tasks'))[0]?.deletedAt).toBeTruthy()
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'done', notification })
    await expect(page.getByText('This item is in the trash')).toBeVisible()
    await page.evaluate((tap) => window.phone.tap(tap), {
      actionId: 'tap',
      notification: { ...notification, id: 6 },
    })
    await expect(taskSheet(page)).toContainText('This task was deleted.')
  })
})

test('the morning names what is due and counts what is late, and opens Today', async ({
  page,
  openTasks,
}) => {
  await openTasks(
    page,
    [
      { title: 'Buy milk', due: 1, priority: 3 },
      { title: 'Post the letter', due: 1 },
      { title: 'Old one', due: -3 },
    ],
    '/goals/tasks',
  )
  await expect
    .poll(() => planned(page))
    .toContain(
      '12-24 08:00 morning 2 tasks due today: Buy milk and Post the letter. And 1 from an earlier day.',
    )
  await tapWhenItComes(page, '2 tasks due today')
  await expect(today(page)).toBeVisible()
})

test('a date that is near comes with the morning, or alone, and then opens its goal', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  const milestone = goalId(2)
  server.save(me, 'goals', { title: 'Run 10 km', target_date: daysAgo(-8) }, goalId(1))
  server.save(me, 'milestones', { title: 'Run 5 km', due_date: daysAgo(-3) }, milestone)
  await openTasks(page, [{ title: 'Buy milk', due: 3 }], '/')
  await expect
    .poll(async () => (await planned(page)).filter((line) => line.includes('08:00')).slice(0, 3))
    .toEqual([
      '12-24 08:00 deadlines Run 10 km: Your goal is due in 7 days.',
      '12-25 08:00 deadlines Run 5 km: Your milestone is due tomorrow.',
      '12-26 08:00 morning Buy milk: Due today. Goal dates: Run 5 km today.',
    ])
  await tapWhenItComes(page, 'Run 10 km')
  await expect(page).toHaveURL(new RegExp(`/goals/${goalId(1)}$`))
  await tapWhenItComes(page, 'Run 5 km')
  await expect(page).toHaveURL(new RegExp(`/goals/milestones/${milestone}$`))
})

test.describe('the evening', () => {
  test('asks for the check-in together with the open habits', async ({ page, openApp }) => {
    await openApp(page, [{ id: habitId(1), name: 'Read' }])
    await plannedFirst(page).toEqual(['12-23 20:00 reminders Read: Still open. How was today?'])
    await tapWhenItComes(page, 'Read')
    await expect(today(page)).toBeVisible()
    await expect(page.getByRole('radio', { name: 'good', exact: true })).toBeVisible()
  })

  test('leaves out what is done', async ({ page, openTasks, server, me }) => {
    plantCheckIn({ server, me }, { day: 0, mood: 4 })
    await openTasks(page, [], '/')
    await plannedFirst(page).toEqual([
      '12-24 20:00 evening How was today?: One tap on a face is enough.',
    ])
  })

  test('shows the check-in also before five, and when it was put away', async ({
    page,
    openTasks,
    server,
    me,
  }) => {
    set({ server, me }, 'evening', { time: '15:00' })
    await openTasks(page, [{ title: 'Buy milk', due: 0 }], '/')
    await tapWhenItComes(page, 'How was today?')
    const good = page.getByRole('radio', { name: 'good', exact: true })
    await expect(good).toBeVisible()
    await page.getByRole('button', { name: /^Put away/ }).click()
    await expect(good).toHaveCount(0)
    const slots = [{ type: 'evening', day: TODAY, time: '15:00' }]
    const extra = { at: `${TODAY}T14:00:00.000Z`, slots, exact: true }
    const notification = { id: 9, title: 'How was today?', body: '', extra }
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'tap', notification })
    await expect(good).toBeVisible()
  })

  test('says so when its day is over', async ({ page, openTasks }) => {
    await openTasks(page, [{ title: 'Buy milk', due: 0 }], '/goals/tasks')
    const slots = [{ type: 'evening', day: daysAgo(1), time: '20:00' }]
    const extra = { at: `${daysAgo(1)}T19:00:00.000Z`, slots, exact: true }
    const notification = { id: 9, title: 'How was today?', body: '', extra }
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'tap', notification })
    await expect(today(page)).toBeVisible()
    await expect(page.getByText('That day is over')).toBeVisible()
  })
})

test.describe('the weekly review', () => {
  test('comes on the last day, and opens also when it was set for the morning', async ({
    page,
    openTasks,
    server,
    me,
  }) => {
    set({ server, me }, 'review', { time: '10:00' })
    await openTasks(page, [{ title: 'Call home', done: 1 }], '/')
    await expect
      .poll(() => planned(page))
      .toContain('12-27 10:00 review Your week: Take a short look back.')
    await tapWhenItComes(page, 'Your week')
    await expect(page).toHaveURL(/\/review$/)
    await expect(page.getByRole('heading', { level: 2, name: 'A quiet week' })).toBeVisible()
  })

  test('does not come once the week was looked at', async ({ page, openTasks }) => {
    await openTasks(page, [{ title: 'Call home', done: 1 }], '/')
    const reviews = async () => (await planned(page)).filter((line) => line.includes('review'))
    await expect.poll(reviews).toHaveLength(1)
    await page.clock.setFixedTime('2026-12-27T17:10:00+01:00')
    await page.goto('/review')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect.poll(reviews).toEqual([])
  })
})

test('the last one says that reminders are paused', async ({ page, openTasks }) => {
  await openTasks(page, [], '/')
  await expect
    .poll(async () => (await planned(page)).at(-1))
    .toBe('12-29 20:00 reminders Reminders are paused: Until you open Goalwren.')
  const last = await page.evaluate(() =>
    Object.values(window.phone.records).find(({ title }) => title === 'Reminders are paused'),
  )
  expect(last?.actionTypeId).toBeUndefined()
})

test.describe('quiet hours', () => {
  const quiet = { quiet_from: '22:00', quiet_to: '07:00' }

  test('gather what they held back into one, which opens Today', async ({
    page,
    openTasks,
    server,
    me,
  }) => {
    set({ server, me }, 'all', quiet)
    await openTasks(
      page,
      [
        { title: 'Pack the bag', due: 1, time: '05:30' },
        { title: 'Take the bus', due: 1, time: '06:15' },
      ],
      '/goals/tasks',
    )
    await expect
      .poll(async () => (await planned(page)).filter((line) => line.startsWith('12-24'))[0])
      .toBe('12-24 07:00 tasks After your quiet hours: Still open: Pack the bag and Take the bus.')
    await tapWhenItComes(page, 'After your quiet hours')
    await expect(today(page)).toBeVisible()
  })

  test('bring last night’s habit in the morning, ticked for that night', async ({
    page,
    openApp,
    server,
    me,
  }) => {
    set({ server, me }, 'all', quiet)
    await openApp(page, [{ id: habitId(1), name: 'Stretch', times: ['22:30'], age: 5 }])
    await expect
      .poll(() => planned(page))
      .toContain('12-24 07:00 reminders Stretch: Still open from yesterday.')
    await tapWhenItComes(page, 'Stretch')
    await expect(page.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeVisible()
    await tapWhenItComes(page, 'Stretch', 'done')
    // Two mornings later, for the evening between.
    await expect
      .poll(() => rowsOf(page, 'habit_logs'))
      .toMatchObject([{ habitId: habitId(1), day: daysAgo(-1), done: true }])
  })
})

test('one type switched off on the phone does not silence the others', async ({
  page,
  openApp,
}) => {
  await onAndroid(page, { silenced: ['reminders'] })
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await plannedFirst(page).toHaveLength(1)
  // The channels exist from the first time on, and the next start knows that one is off.
  await page.reload()
  await plannedFirst(page).toEqual(['12-23 20:00 evening Read: Still open. How was today?'])
})
