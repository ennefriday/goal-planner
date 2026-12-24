import type { Page } from '@playwright/test'
import { expect, habitId, onToday, press, step, test } from './open'

const read = { id: habitId(1), name: 'Read', times: ['17:00'] }
const pray = { id: habitId(2), name: 'Pray', times: ['06:00'] }
const shows = (page: Page, text: string) =>
  expect(page.getByText(text, { exact: true })).toBeVisible()

test('a routine is one item at its time, and everything counts once', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Morning', time: '06:30', steps: [1, 'Stretch', 'Shower'] }], {
    habits: [read, pray],
    path: '/',
  })
  const items = page.getByRole('list', { name: 'Today' }).getByRole('listitem')
  await expect(items).toContainText(['Pray', 'Morning', 'Read'])
  await expect(onToday(page, 'Morning')).toContainText('3 steps')
  // Two habits, and the simple steps together.
  await shows(page, '0 of 3 done')
  await onToday(page, 'Morning').click()
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Stretch')
  await press(page, 'Done')
  await expect(step(page)).toHaveText('Shower')
  await press(page, 'Close')
  await expect(onToday(page, 'Morning')).toContainText('2 of 3')
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'true')
  await shows(page, '1 of 3 done')
  await onToday(page, 'Morning').click()
  await press(page, 'Done')
  await expect(step(page)).toHaveText('All done')
  await press(page, 'Done')
  await expect(onToday(page, 'Morning')).toContainText('Done')
  await shows(page, '2 of 3 done')
  await onToday(page, 'Pray').click()
  await expect(page.getByRole('heading', { level: 1, name: 'All done today' })).toBeVisible()
})

test('a routine alone makes a day, and is off on the others', async ({ page, openRoutines }) => {
  await openRoutines(
    page,
    [
      { name: 'Morning', steps: ['Stretch'] },
      { name: 'Reset', steps: ['Wash'], schedule: { type: 'weekdays', weekdays: [0] } },
    ],
    { path: '/' },
  )
  await expect(onToday(page, 'Morning')).toBeVisible()
  await expect(onToday(page, 'Reset')).toHaveCount(0)
  await shows(page, '0 of 1 done')
  await press(page, 'Show as rows')
  await expect(onToday(page, 'Morning')).toContainText('1 step')
})
