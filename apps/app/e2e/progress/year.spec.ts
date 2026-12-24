import type { Page } from '@playwright/test'
import { block, daysAgo, expect, habitId, readAll, saveLife, settled, test } from './open'

const HABITS = [
  { id: habitId(1), name: 'Read', area: 'education', age: 60, done: [1, 2, 3, 8, 40] },
  {
    id: habitId(2),
    name: 'Run',
    area: 'health',
    age: 60,
    schedule: { type: 'weekdays', weekdays: [1, 3] },
    done: [2],
  },
]
const wall = (page: Page) => block(page, 'The year').getByRole('slider', { name: 'Day' })
const says = (page: Page, words: RegExp) =>
  expect(wall(page)).toHaveAttribute('aria-valuetext', words)
const chooser = (page: Page, name: string) =>
  block(page, 'The year').getByRole('button', { name, exact: true })

/** The tile of a day, counted back from today. */
const tile = (page: Page, back: number) =>
  wall(page)
    .locator('svg')
    .last()
    .locator('rect[rx]:not(.stroke-ink), circle')
    .nth(-1 - back)

test('starts at today, and goes to any day by tap', async ({ page, openApp }) => {
  await openApp(page, HABITS, '/progress')
  await says(page, /^Wed,? 23 Dec 2026, 0 of 2 done$/)
  await settled(page)
  await wall(page).scrollIntoViewIfNeeded()
  await tile(page, 2).scrollIntoViewIfNeeded()
  const box = await tile(page, 2).boundingBox()
  await page.mouse.click((box?.x ?? 0) + 3, (box?.y ?? 0) + 3)
  await says(page, /^Mon,? 21 Dec 2026, 2 of 2 done$/)
  const day = block(page, 'The year').getByRole('link')
  await expect(day).toContainText('2 of 2 done')
  await day.click()
  await expect(page).toHaveURL(/\/calendar\?on=2026-12-21/)
  await page.goBack()
  await expect(wall(page)).toBeVisible()
})

test('arrow keys go by days and weeks, and stop at both ends', async ({ page, openApp }) => {
  await openApp(page, HABITS, '/progress')
  await wall(page).focus()
  await page.keyboard.press('ArrowUp')
  await says(page, /^Tue,? 22 Dec 2026, 1 of 1 done$/)
  await page.keyboard.press('ArrowLeft')
  await says(page, /^Tue,? 15 Dec 2026, 1 of 1 done$/)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await says(page, /23 Dec/)
  await page.keyboard.press('Home')
  // 53 weeks, from a Monday.
  await says(page, /^Mon,? 22 Dec 2025, Nothing planned$/)
  await page.keyboard.press('ArrowUp')
  await says(page, /22 Dec 2025/)
  await page.keyboard.press('End')
  await says(page, /23 Dec 2026/)
})

test('shows one habit in its own colour, also in another month', async ({ page, openApp }) => {
  await openApp(page, HABITS, '/progress')
  await chooser(page, 'All habits').click()
  const sheet = page.getByRole('dialog', { name: 'Show' })
  await sheet.getByRole('button', { name: 'Run' }).click()
  await expect(sheet).toBeHidden()
  await expect(chooser(page, 'Run')).toBeFocused()
  await says(page, /^Wed,? 23 Dec 2026, Not done yet$/)
  await wall(page).focus()
  await page.keyboard.press('ArrowUp')
  await says(page, /, Nothing planned$/)
  await page.keyboard.press('ArrowUp')
  await says(page, /, Done$/)
  await page.keyboard.press('ArrowLeft')
  await says(page, /, Not done$/)
  await page.getByRole('radio', { name: 'Month' }).check()
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(chooser(page, 'Run')).toBeVisible()
  await page.reload()
  await expect(chooser(page, 'Run')).toBeVisible()
  await chooser(page, 'Run').click()
  await sheet.getByRole('button', { name: 'All habits' }).click()
  await expect(chooser(page, 'All habits')).toBeVisible()
  await expect(page).not.toHaveURL(/habit=/)
})

test('in the year view it is that year, with every day of a leap year', async ({
  page,
  openApp,
  server,
  me,
}) => {
  test.slow()
  saveLife(server, me, { days: 1095 })
  await openApp(page, [], '/progress?unit=year&on=2024-06-01')
  await readAll(page)
  // 1 January 2024 was a Monday.
  await expect(wall(page).locator('svg rect[rx]:not(.stroke-ink), svg circle')).toHaveCount(366)
  await says(page, /^Tue,? 31 Dec 2024/)
  await wall(page).focus()
  await page.keyboard.press('Home')
  await says(page, /^Mon,? 1 Jan 2024/)
  expect(daysAgo(0)).toBe('2026-12-23')
})

test('with a single habit there is nothing to choose', async ({ page, openApp }) => {
  await openApp(page, HABITS.slice(0, 1), '/progress')
  await expect(wall(page)).toBeVisible()
  await expect(block(page, 'The year').getByRole('button')).toHaveCount(1)
})
