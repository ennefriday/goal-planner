import type { Page } from '@playwright/test'
import { addHabit, onAndroid, PRAY, rowsOf } from '../phone'
import { test as signedIn } from '../signed-in'
import { expect, press, step } from './open'

// Noon in Lagos, on a Wednesday.
const NOON = new Date('2026-12-23T11:00:00Z')
const test = signedIn
test.use({ timezoneId: 'Africa/Lagos', locale: 'en-GB' })

const EVENING = '22222222-2222-4222-8222-222222222222'
/** What is set for the next days: day and hour in UTC, and what it says. */
const next = (page: Page, count: number) =>
  page.evaluate(
    (count) =>
      Object.values(window.phone.records)
        .filter(({ extra }) => ['habit', 'routine'].includes(extra.slots[0]?.type ?? ''))
        .filter((each) => Date.parse(each.extra.at) > Date.now())
        .sort((a, b) => a.extra.at.localeCompare(b.extra.at))
        .slice(0, count)
        .map((each) => `${each.extra.at.slice(5, 16)} ${each.title}`),
    count,
  )
const tap = (page: Page, actionId: string, day = '2026-12-23') =>
  page.evaluate((given) => window.phone.tap(given), {
    actionId,
    notification: {
      // Each reminder is answered once.
      id: actionId === 'snooze' ? 10 : 9,
      title: 'Evening',
      body: '',
      extra: {
        at: `${day}T20:00:00.000Z`,
        slot: { habitId: null, routineId: EVENING, day, time: '21:00' },
        exact: true,
      },
    },
  })

test.beforeEach(async ({ page, server, me }) => {
  await page.clock.setSystemTime(NOON)
  await onAndroid(page)
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
  await expect.poll(() => next(page, 1)).toEqual(['12-23T17:00 Pray'])
  server.save(
    me,
    'routines',
    { name: 'Evening', starts_on: '2026-01-01', type: 'daily', time: '21:00' },
    EVENING,
  )
  server.save(me, 'routine_steps', { routine_id: EVENING, habit_id: PRAY, sort: 0 })
  server.save(me, 'routine_steps', { routine_id: EVENING, title: 'Lights out', sort: 1 })
  await page.reload()
  await expect.poll(() => next(page, 1)).toEqual(['12-23T20:00 Evening'])
})

test('a routine reminds instead of its habit, until it is complete or deleted', async ({
  page,
}) => {
  expect(await next(page, 4)).toEqual([
    '12-23T20:00 Evening',
    '12-23T20:15 Evening',
    '12-23T20:45 Evening',
    '12-24T20:00 Evening',
  ])
  await page.goto(`/routines/${EVENING}`)
  await press(page, 'Skip')
  await expect(step(page)).toHaveText('Lights out')
  await press(page, 'Done')
  await expect.poll(() => next(page, 1)).toEqual(['12-24T20:00 Evening'])
  await page.goto('/routines')
  await press(page, 'More for Evening')
  await press(page, 'Delete')
  await expect.poll(() => next(page, 1)).toEqual(['12-23T17:00 Pray'])
})

test('a tap opens the routine on its day, and Snooze comes back in ten minutes', async ({
  page,
}) => {
  await tap(page, 'tap')
  await expect(step(page)).toHaveText('Pray')
  await expect(page).toHaveURL(`/routines/${EVENING}`)
  await press(page, 'Close')
  await expect(page).toHaveURL('/')
  // Last night's reminder, answered now.
  await tap(page, 'tap', '2026-12-22')
  await expect(page.getByText('This is for yesterday.')).toBeVisible()
  await press(page, 'Done')
  await expect
    .poll(async () => (await rowsOf(page, 'habit_logs')).map(({ day }) => day))
    .toEqual(['2026-12-22'])

  await page.clock.setSystemTime(new Date('2026-12-23T20:01:00Z'))
  await page.reload()
  await expect.poll(() => next(page, 1)).toEqual(['12-23T20:15 Evening'])
  await tap(page, 'snooze')
  await expect.poll(() => next(page, 2)).toEqual(['12-23T20:11 Evening', '12-24T20:00 Evening'])
})

test('the notification of a routine has no Done', async ({ page }) => {
  const type = await page.evaluate(
    () =>
      Object.values(window.phone.records).find(({ extra }) => extra.slots[0]?.type === 'routine')
        ?.actionTypeId,
  )
  expect(type).toBe('reminder-several')
})
