import type { Page } from '@playwright/test'
import { expect, test } from '../signed-in'

const ID = '00000000-0000-4000-9000-000000000001'
const panel = (page: Page, area: string) =>
  page.locator(`[data-area="${area}"]`).getByRole('region', { name: 'Progress', exact: true })

test('a colour is chosen offline, stays after a restart, and is sent later', async ({
  page,
  server,
  me,
}) => {
  const kept = () =>
    [...server.data.account(me.id).rows.values()].find(({ row }) => row.id === ID)?.row.color
  const area = server.save(me, 'categories', { name: 'Body', icon: 'bike', color: 'health' })
  server.save(me, 'goals', { title: 'Run', category_id: area }, ID)
  await page.goto(`/goals/${ID}`)
  await expect(panel(page, 'health')).toBeVisible()

  server.down = true
  await page.getByRole('button', { name: 'Goal actions' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Colour' }).click()
  await page.getByRole('dialog', { name: 'Colour' }).getByRole('button', { name: 'Violet' }).click()
  await expect(panel(page, 'spiritual')).toBeVisible()
  await page.waitForFunction(() => !history.state?.goalwrenSheets)
  await page.waitForTimeout(300)
  await page.reload()
  await expect(panel(page, 'spiritual')).toBeVisible()
  expect(kept()).toBeFalsy()

  server.down = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(kept, { timeout: 15_000 }).toBe('spiritual')

  // Chosen on another device.
  server.save(me, 'goals', { color: 'financial' }, ID)
  await page.reload()
  await expect(panel(page, 'financial')).toBeVisible()
})
