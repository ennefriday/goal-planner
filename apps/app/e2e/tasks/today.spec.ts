import type { Page } from '@playwright/test'
import { habitId } from '../habits/open'
import { expect, group, restart, savedTasks, settled, test } from './open'

const main = (page: Page) => page.getByRole('main')
/** A task's button on Today: a tap ticks it. */
const item = (page: Page, title: string) =>
  group(page, 'Tasks').getByRole('button', { name: new RegExp(`^${title}`) })

test('today shows what is due and what is late, and counts it with the habits', async ({
  page,
  openApp,
  openTasks,
  server,
  me,
}) => {
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await openTasks(
    page,
    [
      { title: 'Late one', due: -2, goal: 'Run', area: 'health' },
      { title: 'Due now', due: 0, time: '15:00' },
      { title: 'Tomorrow', due: 1 },
      { title: 'Some day' },
    ],
    '/',
  )
  await expect(group(page, 'Tasks').getByRole('listitem')).toHaveCount(2)
  await expect(item(page, 'Late one')).toContainText('Overdue')
  await expect(item(page, 'Due now')).toContainText(/3:00|15:00/)
  await expect(main(page).getByText('0 of 3 done')).toBeVisible()
  await settled(page)

  const before = await item(page, 'Due now').boundingBox()
  await item(page, 'Late one').click()
  await expect(main(page).getByText('1 of 3 done')).toBeVisible()
  await settled(page)
  expect(await item(page, 'Due now').boundingBox()).toEqual(before)
  await item(page, 'Due now').click()
  await page.getByRole('button', { name: 'Read', exact: false }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'All done today' })).toBeVisible()
  await expect
    .poll(() => savedTasks(server, me), { timeout: 15_000 })
    .toEqual(['Due now done', 'Late one done', 'Some day todo', 'Tomorrow todo'])
  await restart(page)
  await expect(page.getByRole('heading', { level: 1, name: 'All done today' })).toBeVisible()
})

test('with only tasks, the add button offers a habit or a task', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Call home', due: 0 }], '/')
  await expect(main(page).getByText('0 of 1 done')).toBeVisible()
  await page.getByRole('button', { name: 'Add', exact: true }).filter({ visible: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Task/ }).click()
  await expect(page.getByRole('dialog', { name: 'Add a task' })).toBeVisible()
})

test('yesterday shows what was done on it, not what was missed', async ({ page, openTasks }) => {
  await openTasks(
    page,
    [
      { title: 'Finished', done: 1 },
      { title: 'Missed', due: -1 },
    ],
    '/',
  )
  await page.getByRole('button', { name: 'Day before' }).click()
  await expect(item(page, 'Finished')).toBeVisible()
  await expect(item(page, 'Missed')).toHaveCount(0)
})
