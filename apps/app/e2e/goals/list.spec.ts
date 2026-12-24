import type { Page } from '@playwright/test'
import { button, daysAgo, expect, goalId, inDays, listed, type SeedGoal, test } from './open'

const goals: SeedGoal[] = [
  { id: goalId(1), title: 'Run', area: 'health', percent: 20, deadline: inDays(30) },
  { id: goalId(2), title: 'Save', area: 'financial', percent: 70, deadline: inDays(5) },
  { id: goalId(3), title: 'Shop', area: 'business', status: 'on_hold', percent: 40 },
  { id: goalId(4), title: 'Books', area: 'health', status: 'completed', percent: 100 },
  { id: goalId(5), title: 'Old', area: 'financial', archived: true },
  { id: goalId(6), title: 'Essay', percent: 10, deadline: daysAgo(3) },
]
const names = (page: Page, wanted: string[]) =>
  expect(listed(page)).toContainText(wanted.map((name) => new RegExp(name)))

async function filter(page: Page, ...chosen: string[]) {
  await button(page, 'Filter and sort').click()
  for (const name of chosen) await page.getByRole('radio', { name, exact: true }).check()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^(Show|No goals)/ })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('each goal shows its progress, its deadline and its state', async ({ page, openGoals }) => {
  await openGoals(page, goals)
  await names(page, [
    'Run.*20%.*In 30 days',
    'Save.*70%.*In 5 days',
    'Shop.*40%.*On hold',
    'Books.*Completed',
    'Essay.*10%.*3 days late',
  ])
  await expect(page.getByText('5 goals')).toBeVisible()
  await expect(listed(page).first()).toHaveAttribute('data-area', 'health')
})

test('cards or a list, remembered on this device', async ({ page, openGoals }) => {
  await openGoals(page, goals)
  await button(page, 'Show as list').click()
  await names(page, ['Run', 'Save', 'Shop', 'Books', 'Essay'])
  await page.reload()
  await expect(button(page, 'Show as cards')).toBeVisible()
})

test('filters by status, life area and archived, and says when nothing is left', async ({
  page,
  openGoals,
}) => {
  await openGoals(page, goals)
  await filter(page, 'Completed')
  await names(page, ['Books'])
  await expect(page.getByText('1 shown')).toBeVisible()
  await filter(page, 'Archived')
  await names(page, ['Old'])
  await button(page, 'Clear filters').click()
  await filter(page, 'Health')
  await names(page, ['Run', 'Books'])
  await filter(page, 'Cancelled')
  await expect(page.getByText('No goals match these filters.')).toBeVisible()
  await button(page, 'Clear filters').last().click()
  await expect(listed(page)).toHaveCount(5)
})

test('a filter stays while a goal is open, and goes when the app closes', async ({
  page,
  openGoals,
}) => {
  await openGoals(page, goals)
  await filter(page, 'On hold')
  await listed(page).click()
  await expect(page).toHaveURL(`/goals/${goalId(3)}`)
  await page.goBack()
  await names(page, ['Shop'])
  await page.reload()
  await expect(listed(page)).toHaveCount(5)
})

test('sorts by deadline, progress and newest', async ({ page, openGoals }) => {
  await openGoals(page, goals)
  await filter(page, 'Deadline')
  await names(page, ['Essay', 'Save', 'Run', 'Shop', 'Books'])
  await expect(button(page, 'Change the order')).toHaveCount(0)
  await filter(page, 'Progress')
  await names(page, ['Books', 'Save', 'Shop', 'Run', 'Essay'])
  await page.reload()
  await names(page, ['Books', 'Save', 'Shop', 'Run', 'Essay'])
})

test('keeps the order the user chooses', async ({ page, openGoals }) => {
  await openGoals(page, goals)
  await button(page, 'Change the order').click()
  await expect(button(page, 'Move Run up')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'Move Essay up').click()
  await names(page, ['Run', 'Save', 'Shop', 'Essay', 'Books'])
  await button(page, 'Move Run down').click()
  await names(page, ['Save', 'Run', 'Shop', 'Essay', 'Books'])
  await button(page, 'Done with the order').click()
  await page.reload()
  await names(page, ['Save', 'Run', 'Shop', 'Essay', 'Books'])
})

test('an open goal sits beside the list, or replaces it on a phone', async ({
  page,
  openGoals,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 800 })
  await openGoals(page, goals)
  await listed(page).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Run' })).toBeVisible()
  const list = page.getByRole('list', { name: 'Your goals' })
  await expect(list).toBeVisible({ visible: !isMobile })
  if (isMobile) await button(page, 'Back').click()
  else await listed(page).nth(1).click()
  await expect(page).toHaveURL(isMobile ? '/goals' : `/goals/${goalId(2)}`)
})
