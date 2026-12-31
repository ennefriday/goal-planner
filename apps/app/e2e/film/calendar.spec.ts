// biome-ignore-all lint: a tool, not a test. The calendar, for the films.
import { onDesk, onPhone, ready, shoot, test } from './shoot'

const week = async (page: any) => {
  await page
    .getByRole('main')
    .getByRole('radio', { name: 'Week', exact: true })
    .check({ force: true })
  await page.waitForTimeout(1200)
  await ready(page)
}
const month = async (page: any) => {
  await page.locator('[data-day]').first().waitFor()
  await page.waitForTimeout(800)
}

test.describe('phone', () => {
  onPhone()

  test('calendar-month, then a day', async ({ page, film }) => {
    await film({ path: '/calendar', life: { done: 3 } })
    await month(page)
    const day = page.locator('[data-day="2026-12-30"]')
    await shoot(page, 'calendar-month', {
      at: { 'day:2026-12-30': day, 'day:2026-12-23': page.locator('[data-day="2026-12-23"]') },
    })
    await day.click()
    await page.waitForTimeout(900)
    await shoot(page, 'calendar-day', { long: true, at: { 'day:2026-12-30': day } })
  })

  test('calendar-week', async ({ page, film }) => {
    await film({ path: '/calendar', life: { done: 3 } })
    await week(page)
    await shoot(page, 'calendar-week', { long: true })
  })
})

test.describe('desk', () => {
  onDesk()

  test('desk-calendar', async ({ page, film }) => {
    await film({ path: '/calendar', life: { done: 3 } })
    await month(page)
    await shoot(page, 'desk-calendar')
  })

  test('desk-calendar-week', async ({ page, film }) => {
    await film({ path: '/calendar', life: { done: 3 } })
    await week(page)
    await shoot(page, 'desk-calendar-week')
  })
})
