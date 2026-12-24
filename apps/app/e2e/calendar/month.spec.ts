import type { Page } from '@playwright/test'
import { whenSynced } from '../badges/open'
import { plantCheckIn } from '../check-in/open'
import { setPin } from '../journal/open'
import { goTo } from '../signed-in'
import { swipe } from './hand'
import {
  area,
  day,
  daysAgo,
  expect,
  FULL,
  habitId,
  onDay,
  onToday,
  plantFull,
  restart,
  settled,
  task,
  test,
} from './open'

const shown = (page: Page) => page.getByRole('main').getByRole('status').first()
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name })
const rows = (page: Page) => page.getByRole('grid').locator('tbody tr')

test('a month says how each day went, and what is due', async ({ page, openCalendar }) => {
  await openCalendar(page, { habits: FULL, plant: plantFull })
  await expect(shown(page)).toHaveText('December')
  const tile = (name: string) => day(page, name)
  // Two of the three habits planned on a Tuesday, and three of three on Wednesday the 16th.
  await expect(tile('Tuesday 22')).toHaveAccessibleName('Tuesday 22 December, 2 of 3 done')
  await expect(tile('Tuesday 22')).toHaveAttribute('data-shade', '2')
  await expect(tile('Wednesday 16')).toHaveAttribute('data-shade', '3')
  await expect(tile('Monday 21')).toHaveAccessibleName(
    /^Monday 21 December, 4 of 4 done, 1 task due$/,
  )
  await expect(tile('Wednesday 23')).toHaveAccessibleName(
    'Wednesday 23 December, today, 1 of 4 done, 2 tasks due',
  )
  await expect(tile('Wednesday 23')).toHaveAttribute('aria-current', 'date')
  await expect(tile('Friday 25')).toHaveAccessibleName(
    'Friday 25 December, 1 task due, 1 milestone due, 4 habits',
  )
  await expect(tile('Friday 25').locator('[data-area]')).toHaveCount(2)
  await expect(tile('Monday 21').locator('[data-area]')).toHaveCount(0)
})

test('the chosen day lists what has a time first, then the rest', async ({
  page,
  openCalendar,
}) => {
  await openCalendar(page, { habits: FULL, plant: plantFull })
  await expect(heading(page, 'Wednesday 23 December')).toBeVisible()
  await expect(page.getByText('1 of 4 habits done')).toBeVisible()
  await expect
    .poll(() => onDay(page))
    .toEqual(['Pray', 'Run', 'Call the bank', 'Read 20 minutes', 'Send the report', 'Drink water'])
  await day(page, 'Friday 25').click()
  await expect(heading(page, 'Friday 25 December')).toBeVisible()
  await expect.poll(() => onDay(page)).toEqual(['Dentist', 'Shelves are full'])
  await expect(page).toHaveURL(/\/calendar\?on=2026-12-25$/)
  await page.getByRole('button', { name: '4 habits', exact: true }).click()
  await expect(page.getByRole('link', { name: /Read 20 minutes/ })).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Today', exact: true }).click()
  await expect(heading(page, 'Wednesday 23 December')).toBeVisible()
  await expect(page).toHaveURL(/\/calendar$/)
})

test('each item opens, and coming back finds the same day', async ({ page, openCalendar }) => {
  await openCalendar(page, { habits: FULL, plant: plantFull }, '/calendar?on=2026-12-25')
  const main = page.getByRole('main')
  await main.getByRole('link', { name: /^Shelves are full/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shelves are full' })).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Friday 25 December')).toBeVisible()
  await main.getByRole('button', { name: /^Dentist/ }).click()
  await expect(page.getByRole('dialog', { name: 'Task' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await day(page, 'Tuesday 29').click()
  await main.getByRole('link', { name: /^Open the shop/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Open the shop' })).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Tuesday 29 December')).toBeVisible()
  await day(page, 'Tuesday 22').click()
  await main.getByRole('link', { name: /^Drink water/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Drink water' })).toBeVisible()
})

test('ticks count as on Today, for today and the two days before', async ({
  page,
  openCalendar,
}) => {
  await openCalendar(page, { habits: FULL, plant: plantFull }, '/calendar?on=2026-12-22')
  const box = (name: string) => page.getByRole('checkbox', { name, exact: true })
  await box('Pray').check()
  await expect(page.getByText('3 of 3 habits done')).toBeVisible()
  await expect(day(page, 'Tuesday 22')).toHaveAttribute('data-shade', '3')

  await day(page, 'Wednesday 23').click()
  await box('Run').check()
  await box('Call the bank').check()
  const water = page.getByRole('button', { name: 'Add to Drink water' })
  await water.click()
  await water.click()
  await expect(page.getByRole('link', { name: 'Drink water 2 of 8 glasses' })).toBeVisible()
  await expect(
    page.getByRole('status').filter({ hasText: 'Drink water, 2 of 8 glasses' }),
  ).toBeAttached()

  await day(page, 'Friday 18').click()
  await expect(heading(page, 'Friday 18 December')).toBeVisible()
  await expect(page.getByRole('main').getByRole('checkbox')).toHaveCount(0)
  await expect.poll(() => onDay(page)).toHaveLength(4)

  await goTo(page, 'Today')
  await expect(onToday(page, 'Run')).toHaveAttribute('aria-pressed', 'true')
  await expect(onToday(page, 'Call the bank')).toHaveAttribute('aria-pressed', 'true')
  await expect(onToday(page, 'Drink water')).toContainText('2 of 8 glasses')
})

test('the date on Today opens it, on the day that is shown', async ({ page, openApp }) => {
  await openApp(page, FULL)
  await page.getByRole('button', { name: 'Day before' }).click()
  await page.getByRole('link', { name: /^Calendar .*22 Dec$/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible()
  await expect(heading(page, 'Tuesday 22 December')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeVisible()
})

test('arrows go to other months, which have four to six rows', async ({ page, openCalendar }) => {
  await openCalendar(page, { habits: FULL })
  await expect(rows(page)).toHaveCount(5)
  const next = page.getByRole('button', { name: 'Next month' })
  await next.click()
  await expect(shown(page)).toHaveText('January 2027')
  await expect(heading(page, 'Friday 1 January')).toBeVisible()
  await next.click()
  await expect(rows(page)).toHaveCount(4)
  await next.click()
  await next.click()
  await next.click()
  await expect(shown(page)).toHaveText('May 2027')
  await expect(rows(page)).toHaveCount(6)
  await restart(page)
  await expect(shown(page)).toHaveText('May 2027')
  await expect(page).toHaveURL(/on=2027-05-01$/)
  for (let month = 0; month < 5; month++) {
    await page.getByRole('button', { name: 'Month before' }).click()
  }
  await expect(heading(page, 'Wednesday 23 December')).toBeVisible()
})

test('a finger swipes to other months, and scrolling stays scrolling', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  test.skip(!isMobile, 'fingers only')
  await openCalendar(page, { habits: FULL, plant: plantFull })
  await settled(page)
  await swipe(page, 300, -160)
  await expect(shown(page)).toHaveText('January 2027')
  await settled(page)
  await swipe(page, 100, 160)
  await expect(shown(page)).toHaveText('December')
  await expect(heading(page, 'Wednesday 23 December')).toBeVisible()
  await settled(page)
  // Too short, from the edge that belongs to the phone, and up: none of them turns the page.
  await swipe(page, 200, -30)
  await swipe(page, 8, 200)
  await swipe(page, 200, -20, 300)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(50)
  await expect(shown(page)).toHaveText('December')
  await expect(page).toHaveURL(/\/calendar$/)
  await expect(page.locator('.calendar-days')).toHaveCSS('translate', '0px')
})

test('a week starts on the day the user chose', async ({ page, openCalendar }) => {
  await openCalendar(page, {
    plant: (server, me) =>
      server.save(
        me,
        'profiles',
        { onboarding_done_at: new Date().toISOString(), week_start: 'sunday' },
        me.id,
      ),
  })
  const first = page.getByRole('grid').getByRole('columnheader').first()
  await expect(first).toContainText('Sunday')
  await expect(rows(page).first().locator('td').nth(2)).toContainText('1')
  await expect(rows(page)).toHaveCount(5)
})

test('after midnight it is still the day before, until the day ends', async ({
  page,
  openCalendar,
}) => {
  await openCalendar(page, {
    habits: FULL,
    plant: (server, me) =>
      server.save(
        me,
        'profiles',
        { onboarding_done_at: new Date().toISOString(), day_ends_at: 180 },
        me.id,
      ),
  })
  await page.clock.setFixedTime('2026-12-24T02:00:00+01:00')
  await page.reload()
  await expect(day(page, 'Wednesday 23')).toHaveAttribute('aria-current', 'date')
  await page.getByRole('checkbox', { name: 'Run', exact: true }).check()
  await page.clock.setFixedTime('2026-12-24T03:00:00+01:00')
  await page.waitForTimeout(300)
  await page.reload()
  await expect(day(page, 'Thursday 24')).toHaveAttribute('aria-current', 'date')
  await expect(day(page, 'Wednesday 23')).toHaveAccessibleName(/2 of 4 done/)
})

test('the mood is shown, and its words stay hidden with the journal', async ({
  page,
  openCalendar,
}) => {
  await openCalendar(
    page,
    { plant: (server, me) => plantCheckIn({ server, me }, { day: 1, mood: 4, win: 'Slept well' }) },
    '/calendar?on=2026-12-22',
  )
  await expect(page.getByText('Mood: Good')).toBeVisible()
  await expect(page.getByText('Slept well')).toBeVisible()
  await expect(page.getByText('Nothing planned.')).toBeVisible()
  await setPin(page)
  await page.goto('/calendar?on=2026-12-22')
  await expect(page.getByText('Mood: Good')).toBeVisible()
  await expect(page.getByText('Slept well')).toHaveCount(0)
})

test('what another device adds arrives by itself', async ({ page, openCalendar, server, me }) => {
  await openCalendar(page, { habits: FULL })
  await expect(day(page, 'Thursday 24')).toHaveAccessibleName(/^Thursday 24 December, 3 habits$/)
  task(server, me, { title: 'From the laptop', due: 1, area: area(server, me, 'career') })
  await whenSynced(page, () =>
    expect(day(page, 'Thursday 24')).toHaveAccessibleName(/1 task due/, { timeout: 2000 }),
  )
  await day(page, 'Thursday 24').click()
  await expect(page.getByRole('button', { name: /^From the laptop/ })).toBeVisible()
})

test('an address that makes no sense shows this month', async ({ page, openCalendar }) => {
  await openCalendar(page, {}, '/calendar?view=year&on=2026-02-31')
  await expect(shown(page)).toHaveText('December')
  await page.goto('/calendar?on=9999-12-31')
  await expect(shown(page)).toHaveText('December')
  await page.goto(`/calendar?on=${daysAgo(-366)}`)
  await expect(page.getByText('Nothing planned.')).toBeVisible()
})

test('many things on one day all show, and long names stay whole', async ({
  page,
  openCalendar,
}) => {
  const long = 'Write to everyone who came to the opening and thank them for the kind words'
  await openCalendar(page, {
    habits: Array.from({ length: 12 }, (_, n) => ({ id: habitId(n + 1), name: `Habit ${n}` })),
    plant: (server, me) => {
      for (let n = 0; n < 20; n++) task(server, me, { title: `Task ${n}`, due: 0 })
      task(server, me, { title: long, due: 0, time: '08:00' })
    },
  })
  await expect.poll(async () => (await onDay(page)).length).toBe(33)
  expect((await onDay(page))[0]).toBe(long)
  await expect(day(page, 'Wednesday 23').locator('[data-area]')).toHaveCount(3)
  await expect(day(page, 'Wednesday 23')).toHaveAccessibleName(/21 tasks due/)
})
