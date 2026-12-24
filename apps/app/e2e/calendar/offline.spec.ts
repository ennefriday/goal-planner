import { expect, test } from '../signed-in'
import { area, day, savedDates, TOMORROW, task } from './open'

test.use({ locale: 'en-GB', timezoneId: 'Africa/Lagos' })

test('a day changes without a connection, stays so after a restart, and is sent later', async ({
  page,
  server,
  me,
}) => {
  await page.clock.setFixedTime('2026-12-23T09:00:00Z')
  task(server, me, { title: 'Call the bank', due: 0, area: area(server, me, 'career') })
  await page.goto('/calendar')
  await expect(day(page, 'Wednesday 23')).toHaveAccessibleName(/1 task due/)

  server.down = true
  await page.getByRole('button', { name: /^Call the bank/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await sheet.getByRole('button', { name: /^Date/ }).click()
  await sheet.getByRole('radio', { name: 'Tomorrow' }).check()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await day(page, 'Thursday 24').click()
  await expect(page.getByRole('button', { name: /^Call the bank/ })).toBeVisible()
  await page.waitForFunction(() => !history.state?.goalwrenSheets)
  await page.waitForTimeout(300)
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Thursday 24 December' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Call the bank' }).check()
  await expect(day(page, 'Thursday 24')).toHaveAccessibleName('Thursday 24 December')

  server.down = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect
    .poll(() => savedDates(server, me), { timeout: 15_000 })
    .toEqual({ 'Call the bank': TOMORROW })
})
