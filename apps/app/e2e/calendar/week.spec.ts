import type { Page } from '@playwright/test'
import { swipe } from './hand'
import { day, expect, FULL, onDay, plantFull, restart, savedDates, settled, test } from './open'

const column = (page: Page, name: string) =>
  page.getByRole('region', { name: new RegExp(`^${name}\\b`) })
const shown = (page: Page) => page.getByRole('main').getByRole('status').first()
const seed = { habits: FULL, plant: plantFull }

test('a phone shows seven days and the chosen one below', async ({
  page,
  openCalendar,
  isMobile,
}) => {
  test.skip(!isMobile, 'phones only')
  await openCalendar(page, seed)
  await page.getByRole('radio', { name: 'Week' }).check()
  await expect(shown(page)).toHaveText('This week')
  await expect(page.getByRole('grid').getByRole('button')).toHaveCount(7)
  await expect.poll(() => onDay(page)).toHaveLength(6)
  await day(page, 'Friday 25').click()
  await expect(page).toHaveURL(/view=week&on=2026-12-25$/)
  await expect.poll(() => onDay(page)).toEqual(['Dentist', 'Shelves are full'])
  await settled(page)
  await swipe(page, 300, -160)
  await expect(page.getByRole('heading', { level: 2, name: 'Monday 28 December' })).toBeVisible()
  await expect(shown(page)).toHaveText(/^28 Dec . 3 Jan 2027$|28 Dec 2026 . 3 Jan 2027/)
  await restart(page)
  await expect(page.getByRole('heading', { level: 2, name: 'Monday 28 December' })).toBeVisible()
  await page.getByRole('button', { name: 'Week before' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Wednesday 23 December' })).toBeVisible()
})

test('a desktop shows seven columns, with things in order', async ({
  page,
  openCalendar,
  isMobile,
  server,
  me,
}) => {
  test.skip(isMobile, 'desktops only')
  await openCalendar(page, seed)
  await page.getByRole('radio', { name: 'Week' }).check()
  await expect(page.getByRole('main').locator('section')).toHaveCount(7)
  const names = (name: string) =>
    column(page, name)
      .locator('li[data-glide]')
      .evaluateAll((cards) => cards.map((card) => card.querySelector('.font-bold')?.textContent))
  await expect
    .poll(() => names('Wednesday 23'))
    .toEqual(['Pray', 'Run', 'Call the bank', 'Read 20 minutes', 'Send the report', 'Drink water'])
  await expect(column(page, 'Tuesday 22')).toContainText('Mood: good')
  await expect(column(page, 'Monday 21')).toContainText('Overdue')

  await column(page, 'Wednesday 23').getByRole('checkbox', { name: 'Run' }).check()
  await expect(column(page, 'Wednesday 23')).toHaveAccessibleName(/2 of 4 done/)
  await column(page, 'Friday 25').getByRole('button', { name: '4 habits', exact: true }).click()
  await expect(column(page, 'Friday 25').getByRole('link', { name: /Run/ })).toBeVisible()

  await page.getByRole('button', { name: 'Add a task on Saturday 26 December' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add a task' })
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Rest')
  await sheet.getByRole('button', { name: 'Add task' }).click()
  await expect.poll(() => names('Saturday 26')).toEqual(['Rest'])
  await expect.poll(() => savedDates(server, me).Rest, { timeout: 15_000 }).toBe('2026-12-26')

  await column(page, 'Friday 25')
    .getByRole('button', { name: /^Dentist/ })
    .click()
  await expect(page.getByRole('dialog', { name: 'Task' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(column(page, 'Tuesday 29')).toContainText('Open the shop')
  await restart(page)
  await expect(column(page, 'Tuesday 29')).toContainText('Open the shop')
})
