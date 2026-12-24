import type { Page } from '@playwright/test'
import { expect, habitId, onToday, restart, test } from './open'

const id = habitId(1)
const read = { id, name: 'Read', area: 'mental', age: 40, done: [1, 2, 3, 4, 40] }
const AT = `/habits/${id}`
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true })
const press = (page: Page, name: string) => button(page, name).click()
const figures = (page: Page) => page.getByRole('main').locator('dl')
/** The note that says why the habit isn't running. */
const rest = (page: Page, words: string | RegExp) =>
  expect(page.getByText(words).filter({ visible: true }).last()).toBeVisible()
/** The habits a filter shows. */
async function listed(page: Page, filter: string) {
  await page.goto('/habits')
  await page.getByRole('radio', { name: filter }).check()
  return page.getByRole('list', { name: 'Your habits' }).getByRole('link')
}

test('shows the streak and the months', async ({ page, openApp }) => {
  await openApp(page, [read], AT)
  await expect(page).toHaveTitle('Read · Goalwren')
  await expect(figures(page)).toContainText('4 days')
  await expect(figures(page)).toContainText('13%')
  await expect(page.getByText('Saturday 19 December, done')).toBeAttached()
  await expect(page.getByText('Friday 18 December, missed')).toBeAttached()
  await expect(button(page, 'Next month')).toHaveAttribute('aria-disabled', 'true')
  await press(page, 'Month before')
  await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible()
  await expect(page.getByText('Friday 13 November, done')).toBeAttached()
  await expect(button(page, 'Month before')).toHaveAttribute('aria-disabled', 'true')
})

test('today and the two days before can be changed, and nothing older', async ({
  page,
  openApp,
}) => {
  await openApp(page, [read], AT)
  const yesterday = button(page, 'Tuesday 22 December')
  await expect(yesterday).toHaveAttribute('aria-pressed', 'true')
  await yesterday.click()
  await expect(yesterday).toHaveAttribute('aria-pressed', 'false')
  await yesterday.click()
  await expect(yesterday).toHaveAttribute('aria-pressed', 'true')
  await press(page, 'Wednesday 23 December')
  await expect(figures(page)).toContainText('5 days')
  await expect(button(page, 'Monday 21 December')).toBeVisible()
  await expect(button(page, 'Sunday 20 December')).toHaveCount(0)
  await expect(button(page, 'Thursday 24 December')).toHaveCount(0)
})

test('an amount from yesterday can be put right', async ({ page, openApp }) => {
  await openApp(page, [{ ...read, target: 8, unit: 'glasses', done: [1] }], `/habits/${id}`)
  await press(page, 'Tuesday 22 December, 8 of 8 glasses')
  await page.getByRole('textbox').fill('5')
  await press(page, 'Save amount')
  await expect(button(page, 'Tuesday 22 December, 5 of 8 glasses')).toBeVisible()
  await expect(figures(page)).toContainText('0 days')
})

test('pause, then resume', async ({ page, openApp }) => {
  await openApp(page, [read], AT)
  await press(page, 'Pause')
  await press(page, 'Pause habit')
  await expect(button(page, 'Resume')).toBeVisible()
  await expect(await listed(page, 'Paused')).toHaveCount(1)
  await page.goto('/')
  await expect(page.getByText('Nothing planned today.')).toBeVisible()
  await page.goto(`/habits/${id}`)
  await press(page, 'Resume')
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(figures(page)).toContainText('4 days')
  await page.goto('/')
  await expect(onToday(page, 'Read')).toBeVisible()
})

test('pause until a date, and it comes back by itself', async ({ page, openApp }) => {
  await openApp(page, [read], AT)
  await press(page, 'Pause')
  await page.getByRole('radio', { name: 'Until a date' }).check()
  const date = page.getByLabel('Start again on')
  await expect(date).toHaveValue('2026-12-30')
  await date.fill('2026-12-23')
  await press(page, 'Pause habit')
  await expect(page.getByRole('alert')).toHaveText('Choose a later date.')
  await date.fill('')
  await press(page, 'Pause habit')
  await expect(page.getByRole('alert')).toHaveText('Choose a date.')
  await date.fill('2026-12-26')
  await press(page, 'Pause habit')
  await rest(page, /^Paused\. Back on Sat,? 26 Dec$/)
  await page.clock.setFixedTime('2026-12-26T09:00:00')
  await page.goto('/')
  await expect(onToday(page, 'Read')).toContainText('4 day streak')
})

test('end keeps the history, and it can start again', async ({ page, openApp }) => {
  await openApp(page, [read], AT)
  await press(page, 'End')
  await rest(page, /^Ended on Wed,? 23 Dec$/)
  await press(page, 'Undo')
  await expect(button(page, 'End')).toBeVisible()
  await press(page, 'End')
  await rest(page, /^Ended on/)
  await page.clock.setFixedTime('2026-12-28T09:00:00')
  await restart(page)
  await expect(figures(page)).toContainText('4 days')
  await expect(page.getByText('Tuesday 22 December, done')).toBeAttached()
  await expect(await listed(page, 'Ended')).toHaveCount(1)
  await page.goto(`/habits/${id}`)
  await press(page, 'Start again')
  await expect(button(page, 'End')).toBeVisible()
  await page.goto('/')
  await expect(onToday(page, 'Read')).toBeVisible()
})

test('archive hides it with its history, and it can come back', async ({ page, openApp }) => {
  await openApp(page, [read], AT)
  await press(page, 'Archive')
  await expect(page.getByText('Habit archived')).toBeVisible()
  await expect(page.getByText('Tuesday 22 December, done')).toBeAttached()
  await expect(button(page, 'Edit')).toHaveCount(0)
  await expect(await listed(page, 'Archived')).toHaveCount(1)
  await page.getByRole('radio', { name: 'Active' }).check()
  await expect(page.getByText('No active habits.')).toBeVisible()
  await page.goto(`/habits/${id}`)
  await press(page, 'Bring back')
  await press(page, 'Archive')
  await press(page, 'Undo')
  await expect(button(page, 'Edit')).toBeVisible()
})

test('delete offers archive, moves to the trash, and can be undone', async ({ page, openApp }) => {
  const remove = async () => {
    await press(page, 'Delete')
    await press(page, 'Delete habit')
    await expect(page).toHaveURL('/habits')
    await expect(page.getByText('Start with one small habit.')).toBeVisible()
  }
  await openApp(page, [read], AT)
  await press(page, 'Delete')
  await press(page, 'Archive instead')
  await press(page, 'Undo')
  await remove()
  await press(page, 'Undo')
  await expect(page.getByRole('list', { name: 'Your habits' }).getByRole('link')).toHaveCount(1)

  await page.goto(`/habits/${id}`)
  await remove()
  await page.goto(`/habits/${id}`)
  await expect(page.getByText('This habit is in the trash.')).toBeVisible()
  await press(page, 'Restore habit')
  await expect(figures(page)).toContainText('4 days')
})

test('an address without a habit offers a way on', async ({ page, openApp }) => {
  await openApp(page, [read], '/habits/nothing')
  await expect(page.getByRole('heading', { name: 'Habit not found' })).toBeVisible()
  await page.getByRole('link', { name: 'See your habits' }).click()
  await expect(page).toHaveURL('/habits')
})

test('Back returns to where the habit was opened from', async ({ page, openApp, isMobile }) => {
  test.skip(!isMobile, 'on a wide screen the list stays beside the habit')
  await openApp(page, [read])
  await onToday(page, 'Read').click({ delay: 600 })
  await press(page, 'Back')
  await expect(page).toHaveURL('/')
})
