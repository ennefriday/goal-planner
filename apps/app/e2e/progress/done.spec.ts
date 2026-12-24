import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import { whenSynced } from '../badges/open'
import { goTo } from '../signed-in'
import { block, daysAgo, expect, habitId, readAll, saveLife, settled, TODAY, test } from './open'

// Today is Wednesday 23 December.
const READ = { id: habitId(1), name: 'Read', area: 'education', age: 60 }
const bar = (page: Page, name: RegExp) => block(page, 'Done').getByRole('radio', { name })
const number = (page: Page) => block(page, 'Done').getByRole('paragraph').first()
const compared = (page: Page) => block(page, 'Done').getByText(/than (at|the)/)

test('says what will fill each part while there is nothing', async ({ page, openApp }) => {
  await openApp(page, [], '/progress')
  await expect(block(page, 'Done')).toContainText('What you finish shows up here.')
  await expect(block(page, 'The year')).toContainText('Each day you do your habits fills a tile')
  await expect(block(page, 'Habits')).toContainText('Your habits show up here.')
  await readAll(page)
  await expect(block(page, 'Life areas')).toContainText('What you do colours this wall.')
  // No empty chart, and nothing to explain.
  await expect(page.getByRole('radio', { name: /done$/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'How is this counted?' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(block(page, 'Done')).toContainText('Nothing from this time.')
})

test('counts a week, a month and a year, and compares as many days', async ({ page, openApp }) => {
  // Monday, Tuesday and today. Of the week before: Monday, Tuesday, and Sunday, which is not compared yet.
  await openApp(page, [{ ...READ, done: [0, 1, 2, 3, 8, 9] }], '/progress')
  await expect(number(page)).toHaveText('3')
  await expect(compared(page)).toHaveText('1 more than at this point last week')
  await expect(block(page, 'Done').getByRole('radio')).toHaveCount(3)
  await expect(bar(page, /^Today so far, 1 done$/)).toBeVisible()

  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(number(page)).toHaveText('3')
  await expect(compared(page)).toHaveText('3 more than the week before')
  await expect(bar(page, /^Sun,? 20 Dec, 1 done$/)).toBeVisible()
  await expect(bar(page, /^Wed,? 16 Dec, 0 done$/)).toBeVisible()

  await page.getByRole('radio', { name: 'Month' }).check()
  await expect(number(page)).toHaveText('6')
  await expect(compared(page)).toHaveText('6 more than at this point last month')
  await expect(bar(page, /^14.*20 Dec, 3 done$/)).toBeVisible()
  await expect(bar(page, /^21.*27 Dec so far, 3 done$/)).toBeVisible()

  await page.getByRole('radio', { name: 'Year' }).check()
  await expect(bar(page, /^December so far, 6 done$/)).toBeVisible()
  await expect(bar(page, /^November, 0 done$/)).toBeVisible()
  // The habit began in October, so there is no whole year before.
  await expect(number(page)).toHaveText('6')
  await expect(compared(page)).toHaveCount(0)
})

test('says a lower number plainly', async ({ page, openApp }) => {
  await openApp(page, [{ ...READ, done: [1, 7, 8, 9] }], '/progress')
  await expect(number(page)).toHaveText('1')
  await expect(compared(page)).toHaveText('2 fewer than at this point last week')
})

test('a bar says its exact number by touch, by mouse and by keyboard', async ({
  page,
  openApp,
  isMobile,
}) => {
  await openApp(page, [{ ...READ, done: [0, 1, 2, 9] }], '/progress')
  const chart = block(page, 'Done').getByRole('group', { name: 'Done over time' })
  const said = chart.locator('p')
  await expect(said).toHaveText('1')
  if (isMobile) await bar(page, /^Mon/).tap()
  else await bar(page, /^Mon/).hover()
  await expect(said).toHaveText(/^Mon,? 21 Dec, 1 done$/)
  if (!isMobile) {
    await page.mouse.move(0, 0)
    await expect(said).toHaveText('1')
  }
  await bar(page, /^Mon/).focus()
  await page.keyboard.press('ArrowRight')
  await expect(said).toHaveText(/^Tue,? 22 Dec, 1 done$/)
  await page.keyboard.press('ArrowRight')
  await expect(said).toHaveText('Today so far, 1 done')
  // The days ahead have nothing to say, so it goes round.
  await page.keyboard.press('ArrowRight')
  await expect(said).toHaveText(/^Mon/)
})

test('each number says how it is counted', async ({ page, openApp }) => {
  await openApp(page, [{ ...READ, done: [0] }], '/progress')
  const how = block(page, 'Done').getByRole('button', { name: 'How is this counted?' })
  await expect(block(page, 'Done').getByText(/^Each day a habit was done/)).toBeHidden()
  await how.click()
  await expect(how).toHaveAttribute('aria-expanded', 'true')
  await expect(block(page, 'Done').getByText(/^Each day a habit was done/)).toBeVisible()
  await how.click()
  await expect(block(page, 'Done').getByText(/^Each day a habit was done/)).toBeHidden()
})

test('a tick on another device arrives while the screen is open', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page, [{ ...READ, done: [1] }], '/progress')
  await expect(number(page)).toHaveText('1')
  const log = { habit_id: READ.id, day: TODAY, done: true }
  server.save(me, 'habit_logs', log, fixedId('habit_logs', READ.id, TODAY))
  await whenSynced(page, () => expect(number(page)).toHaveText('2', { timeout: 2000 }))
  await expect(block(page, 'The year').getByRole('slider')).toHaveAttribute(
    'aria-valuetext',
    /23 Dec 2026, 1 of 1 done$/,
  )
  await expect(bar(page, /^Today so far, 1 done$/)).toBeVisible()
})

test('a new device waits for all of the history before it counts', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveLife(server, me, { days: 30 })
  let arrive = () => {}
  const held = new Promise<void>((done) => {
    arrive = done
  })
  await page.route('**/rest/v1/rpc/pull_changes', async (route) => {
    await held
    await route.fallback()
  })
  await openApp(page, [], '/progress')
  await expect(page.getByText('Your history is still on its way to this device.')).toBeVisible()
  await expect(block(page, 'Done')).toHaveCount(0)
  arrive()
  await expect(block(page, 'Done').getByRole('radio').first()).toBeVisible()
  await expect(page.getByText('Your history is still on its way')).toBeHidden()
})

test('three years: every time can be opened, back to the first', async ({
  page,
  openApp,
  server,
  me,
}) => {
  test.slow()
  saveLife(server, me, { days: 1095 })
  await openApp(page, [], '/progress?unit=year')
  await expect(number(page)).toHaveText(/^1,\d{3}$/)
  await expect(compared(page)).toHaveText(/^\d+ (more|fewer) than at this point last year$/)
  for (const year of ['2025', '2024']) {
    await page.getByRole('button', { name: 'Earlier' }).click()
    await expect(page.getByText(year, { exact: true })).toBeVisible()
    await expect(bar(page, new RegExp(`^January ${year}, \\d+ done$`))).toBeVisible()
  }
  // The first habits began on Christmas Eve of 2023, so 2024 has nothing whole to be compared with.
  await expect(compared(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(bar(page, /^December 2023, \d+ done$/)).toBeVisible()
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(block(page, 'Done')).toContainText('Nothing from this time.')
  expect(daysAgo(1095)).toBe('2023-12-24')
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('counts a tick at once', async ({ page, context, openApp }) => {
    await openApp(page, [{ ...READ, done: [1] }])
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await goTo(page, 'Progress')
    await expect(number(page)).toHaveText('1')
    await goTo(page, 'Today')
    await page.getByRole('main').getByRole('button', { name: /^Read/ }).first().click()
    await settled(page)
    await goTo(page, 'Progress')
    await expect(number(page)).toHaveText('2')
  })
})
