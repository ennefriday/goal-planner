import type { Page } from '@playwright/test'
import { rowsOf } from '../phone'
import { expect, habitId, logs, onToday, press, run, step, TODAY, test } from './open'

const read = { id: habitId(1), name: 'Read' }
const water = { id: habitId(2), name: 'Water', target: 8, unit: 'glasses' }
const walk = { id: habitId(3), name: 'Walk' }
const at = (page: Page, place: string) =>
  expect(page.getByText(place, { exact: true })).toBeVisible()
/** How often the way back has an entry in the history. */
const entries = (page: Page, count: number) =>
  page.waitForFunction((n) => (history.state?.goalwrenSheets ?? 0) === n, count)
const ended = (page: Page, words: string) => expect(step(page)).toHaveText(words)

test('one step after another, to a calm end', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 'Stretch', 'Shower'] }], {
    habits: [read],
  })
  await run(page, 'Morning')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await at(page, '1 of 3')
  await expect(step(page)).toHaveText('Read')
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0)
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Stretch')
  await at(page, '2 of 3')
  await press(page, 'Skip')
  await expect(step(page)).toHaveText('Shower')
  await press(page, 'Done')
  await ended(page, 'Finished')
  await at(page, '2 done, 1 skipped')
  await press(page, 'Done')
  await expect(page).toHaveURL('/routines')
  await expect(page.getByRole('link', { name: /Morning/ })).toContainText('2 done, 1 skipped')
  expect(await logs(page)).toEqual([`${TODAY} 1 done`])
  // Opened again it shows its end, from where its steps can still be changed.
  await run(page, 'Morning')
  await ended(page, 'Finished')
  await press(page, 'Back')
  await expect(step(page)).toHaveText('Shower')
})

test('leaving keeps the place, also after a restart', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One', 'Two', 'Three'] }])
  await run(page, 'Morning')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Two')
  await press(page, 'Close')
  await expect(page.getByRole('link', { name: /Morning/ })).toContainText('1 of 3')
  await run(page, 'Morning')
  await expect(step(page)).toHaveText('Two')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Three')
  await entries(page, 1)
  // Reloading in the very moment of a new entry confuses the browser about where it is.
  await page.waitForTimeout(700)
  await page.reload()
  await expect(step(page)).toHaveText('Three')
  await press(page, 'Close')
  await expect(page).toHaveURL('/routines')
})

test('going back changes nothing, and Not done takes the tick back', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 3] }], { habits: [read, walk] })
  await run(page, 'Morning')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Walk')
  await press(page, 'Back')
  await expect(step(page)).toHaveText('Read')
  await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0)
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 1 done`])
  await press(page, 'Next')
  await expect(step(page)).toHaveText('Walk')
  await press(page, 'Back')
  await press(page, 'Not done')
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible()
  await expect(step(page)).toHaveText('Read')
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 1 open`])
  await press(page, 'Skip')
  await expect(step(page)).toHaveText('Walk')
  expect(await logs(page)).toEqual([`${TODAY} 1 open`])
})

test('the phone’s back button goes through the steps seen, then leaves', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 'Two', 'Three'] }], { habits: [read] })
  await run(page, 'Morning')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Two')
  await entries(page, 1)
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Three')
  await entries(page, 2)
  await page.goBack()
  await expect(step(page)).toHaveText('Two')
  await page.goBack()
  await expect(step(page)).toHaveText('Read')
  await entries(page, 0)
  await page.goBack()
  await expect(page).toHaveURL('/routines')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Morning/ })).toContainText('2 of 3')
  expect(await logs(page)).toEqual([`${TODAY} 1 done`])
})

test('Close leaves in one go from any step, and Back doesn’t return', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One', 'Two', 'Three'] }], { path: '/' })
  await onToday(page, 'Morning').click()
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Two')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Three')
  await entries(page, 2)
  await press(page, 'Close')
  await expect(page).toHaveURL('/')
  await expect(onToday(page, 'Morning')).toContainText('2 of 3')
})

test('a habit ticked elsewhere is passed over, and says so', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 'Stretch', 3, 'Shower'] }], {
    habits: [{ ...read, done: [0] }, walk],
    path: '/',
  })
  await onToday(page, 'Walk').click()
  await onToday(page, 'Morning').click()
  await expect(step(page)).toHaveText('Stretch')
  await expect(page.getByText('Read is already done.')).toBeVisible()
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Shower')
  await expect(page.getByText('Walk is already done.')).toBeVisible()
  await at(page, '4 of 4')
  await press(page, 'Done')
  await ended(page, 'All done')
})

test('a habit that counts takes what was done, or all of it', async ({ page, openRoutines }) => {
  const push = { id: habitId(4), name: 'Push-ups', target: 20, step: 5 }
  await openRoutines(page, [{ name: 'Morning', steps: [2, 4] }], { habits: [water, push] })
  await run(page, 'Morning')
  const field = page.getByRole('textbox')
  await expect(page.getByRole('button', { name: 'Done, 8 of 8 glasses' })).toBeVisible()
  await press(page, /^One more/)
  await press(page, 'Done, 1 of 8 glasses')
  await expect(step(page)).toHaveText('Push-ups')
  await press(page, 'Done, 20 of 20')
  await ended(page, 'All done')
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 2 1`, `${TODAY} 4 done 20`])
  await press(page, 'Back')
  await press(page, 'Back')
  await expect(step(page)).toHaveText('Water')
  await expect(field).toHaveValue('1')
  await field.fill('many')
  await press(page, 'Done')
  await expect(page.getByRole('alert')).toHaveText('Enter a number')
  await expect(field).toBeFocused()
  await field.fill('0')
  await press(page, 'Not done')
  await expect(step(page)).toHaveText('Water')
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible()
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 2 0`, `${TODAY} 4 done 20`])
  await field.fill('2,5')
  await field.press('Enter')
  await ended(page, 'All done')
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 2 2.5`, `${TODAY} 4 done 20`])
})

test('steps answered after midnight count for the evening they belong to', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Evening', steps: ['Tidy up', 1] }], { habits: [read] })
  await page.clock.setFixedTime(`${TODAY}T23:58:00`)
  await run(page, 'Evening')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Read')
  await page.clock.setFixedTime('2026-12-24T00:02:00')
  await press(page, 'Done')
  await ended(page, 'All done')
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 1 done`])
  expect((await rowsOf(page, 'routine_runs')).map(({ day }) => day)).toEqual([TODAY])
})

test('coming back on another day starts that day’s run', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 'Stretch'] }], { habits: [read] })
  await run(page, 'Morning')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Stretch')
  await page.clock.setFixedTime('2026-12-24T07:00:00')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(step(page)).toHaveText('Read')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Stretch')
  await expect.poll(() => logs(page)).toEqual([`${TODAY} 1 done`, '2026-12-24 1 done'])
})

test('yesterday’s routine can be finished late, and says whose day it is', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Evening', steps: [1, 'Tidy up'] }], {
    habits: [{ ...read, age: 5 }],
    path: '/',
  })
  await press(page, 'Day before')
  await expect(page.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeVisible()
  await onToday(page, 'Evening').click()
  await expect(page.getByText('This is for yesterday.')).toBeVisible()
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Tidy up')
  await expect.poll(() => logs(page)).toEqual(['2026-12-22 1 done'])
  await press(page, 'Do today’s')
  await expect(step(page)).toHaveText('Read')
  await expect(page.getByText('This is for yesterday.')).toHaveCount(0)
})

test('an answer that can’t be saved brings its step back', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: [1, 'Stretch'] }], { habits: [read] })
  await run(page, 'Morning')
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
    console.error = () => {}
  })
  await press(page, 'Done')
  await expect(page.getByText('That couldn’t be saved. Try again.')).toBeVisible()
  await expect(step(page)).toHaveText('Read')
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible()
})

test('a double tap answers one step', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One', 'Two', 'Three'] }])
  await run(page, 'Morning')
  const box = await page.getByRole('button', { name: 'Done' }).boundingBox()
  if (!box) throw new Error('nothing to tap')
  await page.waitForTimeout(350)
  const twice = () => page.mouse.dblclick(box.x + 40, box.y + 20)
  await twice()
  await expect(step(page)).toHaveText('Two')
  await page.waitForTimeout(350)
  await expect(step(page)).toHaveText('Two')
  await twice()
  await page.waitForTimeout(350)
  await expect(step(page)).toHaveText('Three')
  await twice()
  await page.waitForTimeout(350)
  // Not closed either.
  await ended(page, 'All done')
})

test('habits that rest today are left out', async ({ page, openRoutines }) => {
  const sundays = { type: 'weekdays', weekdays: [0] }
  const rest = { id: habitId(5), name: 'Rest', schedule: sundays }
  const ids = await openRoutines(
    page,
    [
      { name: 'Morning', steps: [5, 'Stretch'] },
      { name: 'Week', steps: [5] },
    ],
    { habits: [rest] },
  )
  await run(page, 'Morning')
  await at(page, '1 of 1')
  await page.goto(`/routines/${ids.Week}`)
  await ended(page, 'Its habits rest today')
  await press(page, 'Edit routine')
  await expect(page.getByRole('dialog', { name: 'Edit routine' })).toBeVisible()
})

test('a deleted or unknown routine offers a way on', async ({ page, openRoutines }) => {
  const ids = await openRoutines(page, [{ name: 'Morning', steps: ['One'] }])
  await press(page, 'More for Morning')
  await press(page, 'Delete')
  await expect(page.getByText('Routine deleted. Its habits stay.')).toBeVisible()
  await page.goto(`/routines/${ids.Morning}`)
  await expect(page.getByText('This routine is in the trash.')).toBeVisible()
  await press(page, 'Restore routine')
  await expect(step(page)).toHaveText('One')
  await page.goto(`/routines/${habitId(9)}`)
  await page.getByRole('link', { name: 'See your routines' }).click()
  await expect(page).toHaveURL('/routines')
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('runs without a connection', async ({ page, context, openRoutines }) => {
    await openRoutines(page, [{ name: 'Morning', steps: [1, 'Stretch'] }], { habits: [read] })
    // The next screen's file comes ahead of the tap, a moment after this one.
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await run(page, 'Morning')
    await press(page, 'Done')
    await expect(step(page)).toHaveText('Stretch')
    await press(page, 'Done')
    await ended(page, 'All done')
    expect(await logs(page)).toEqual([`${TODAY} 1 done`])
  })
})
