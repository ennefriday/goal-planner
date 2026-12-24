import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import {
  daysAgo,
  expect,
  habitId,
  onToday,
  restart,
  type SeedHabit,
  settled,
  test,
} from '../habits/open'
import { onAndroid } from '../phone'
import { goTo } from '../signed-in'
import { card, saveBadges } from './open'

const count = (days: number) => Array.from({ length: days }, (_, n) => n + 1)
const pray: SeedHabit = { id: habitId(1), name: 'Pray', area: 'spiritual' }
const read: SeedHabit = { id: habitId(2), name: 'Read', area: 'mental', done: count(6) }
/** Longer than the pause after which a card may come. */
const A_WHILE = 1800
const nice = (page: Page) => card(page).getByRole('button', { name: 'Nice' })

test('ticking a first habit is celebrated once, with one button', async ({ page, openApp }) => {
  await onAndroid(page)
  await openApp(page, [pray])
  await onToday(page, 'Pray').click()
  // The tick comes first.
  await expect(onToday(page, 'Pray')).toHaveAttribute('aria-pressed', 'true')
  await expect(card(page)).toHaveCount(0)
  await expect(card(page)).toContainText('New badge')
  await expect(card(page)).toContainText('First habit')
  await expect(card(page)).toContainText('You did “Pray” for the first time.')
  await expect(card(page).getByRole('button')).toHaveCount(1)
  expect(await page.evaluate(() => window.phone.felt)).toEqual(['LIGHT', 'MEDIUM'])
  await nice(page).click()
  await expect(card(page)).toHaveCount(0)
  await onToday(page, 'Pray').click()
  await onToday(page, 'Pray').click()
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
  await goTo(page, 'Progress')
  await expect(page.getByRole('button', { name: 'First habit, earned' })).toBeVisible()
})

test('a screen reader hears it, and the focus stays where it is', async ({ page, openApp }) => {
  await openApp(page, [pray])
  await onToday(page, 'Pray').focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('status').filter({ has: card(page) })).toContainText('First habit')
  await expect(onToday(page, 'Pray')).toBeFocused()
  await nice(page).focus()
  await page.keyboard.press('Escape')
  await expect(card(page)).toHaveCount(0)
  await expect(onToday(page, 'Pray')).toBeFocused()
})

test('several at once share one card, and one vibration', async ({ page, openApp }) => {
  await onAndroid(page)
  await openApp(page, [{ ...read, done: count(29) }])
  await onToday(page, 'Read').click()
  await expect(card(page)).toContainText('3 new badges')
  await expect(card(page)).toContainText('First habit, 7 days and 30 days.')
  expect(await page.evaluate(() => window.phone.felt)).toEqual(['LIGHT', 'MEDIUM'])
  await nice(page).click()
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
})

test('it waits while habits are ticked one after another', async ({ page, openApp }) => {
  const habits = count(5).map((n) => ({ id: habitId(n), name: `Habit ${n}` }))
  await openApp(page, habits)
  for (const { name } of habits) {
    await onToday(page, name).click()
    await page.waitForTimeout(500)
    await expect(card(page)).toHaveCount(0)
  }
  for (const { name } of habits) {
    await expect(onToday(page, name)).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(card(page)).toContainText('First habit')
})

test('a tap meant for what is under it still arrives while it rises', async ({
  page,
  openApp,
  isMobile,
}) => {
  test.skip(!isMobile, 'on a desktop nothing is under it')
  await openApp(page, [pray, read])
  await onToday(page, 'Pray').click()
  const add = await page.getByRole('button', { name: 'Add', exact: true }).boundingBox()
  if (!add) throw new Error('No Add button')
  await card(page).waitFor()
  await page.touchscreen.tap(add.x + add.width / 2, add.y + add.height / 2)
  await expect(page.getByRole('dialog', { name: 'Add' })).toBeVisible()
})

test('it waits for typing, for a sheet, and for a message', async ({ page, openApp }) => {
  await openApp(page, [pray])
  await onToday(page, 'Pray').click()
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('dialog', { name: 'Add' }).waitFor()
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/goals/tasks')
  const field = page.getByRole('textbox', { name: 'Add a task' })
  await field.click()
  await field.pressSequentially('Buy rice', { delay: 40 })
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
  await expect(field).toBeFocused()
  await field.press('Enter')
  await field.blur()
  await expect(card(page)).toContainText('First habit')
})

test('a message with Undo rises above the card, and both can be reached', async ({
  page,
  openApp,
}) => {
  await openApp(page, [pray])
  await onToday(page, 'Pray').click()
  await card(page).waitFor()
  await settled(page)
  await page.getByRole('button', { name: 'Put away for this morning' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Put away for this morning' })).toBeVisible()
  await nice(page).click()
  await expect(card(page)).toHaveCount(0)
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('without a connection it is just the same', async ({ page, context, openApp }) => {
    await openApp(page, [read])
    await context.setOffline(true)
    await onToday(page, 'Read').click()
    await expect(card(page)).toContainText('2 new badges')
  })
})

test('a badge that comes from another device is not celebrated', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page, [pray])
  saveBadges(server, me, [{ key: 'first_goal', name: 'Sing', day: daysAgo(1) }])
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await goTo(page, 'Progress')
  await expect(page.getByRole('button', { name: 'First goal, earned' })).toBeVisible()
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
})

test('closed before it was seen, it comes at the next start, and only then', async ({
  page,
  openApp,
}) => {
  await openApp(page, [pray])
  await onToday(page, 'Pray').click()
  await restart(page)
  await expect(card(page)).toContainText('First habit')
  // Seen, but not answered.
  await page.waitForTimeout(800)
  await restart(page)
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
})

test('it says the name of a habit that was deleted before the card came', async ({
  page,
  openApp,
}) => {
  await openApp(page, [{ ...read, done: count(6) }])
  await onToday(page, 'Read').click()
  await goTo(page, 'Habits')
  await page.getByRole('link', { name: /Read/ }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete habit' }).click()
  // A message stays for as long as a mouse rests on it.
  await page.mouse.move(0, 0)
  await expect(card(page)).toContainText('2 new badges', { timeout: 15_000 })
  await nice(page).click()
  await goTo(page, 'Progress')
  await page.getByRole('button', { name: '7 days, earned' }).click()
  await expect(page.getByRole('dialog')).toContainText('A 7 day streak with “Read”.')
})

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({ page, openApp }) => {
    await page.emulateMedia({ colorScheme: theme })
    await openApp(page, [read])
    await onToday(page, 'Read').click()
    await card(page).waitFor()
    await settled(page)
    const { violations } = await new AxeBuilder({ page }).include('[data-reward]').analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
  })
}

test('it fits a small phone with large text', async ({ page, openApp, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 320, height: 640 })
  await openApp(page, [{ ...read, name: 'Donaudampfschifffahrtsgesellschaft'.repeat(3), done: [] }])
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await onToday(page, 'Donau').click()
  await card(page).waitFor()
  await settled(page)
  const box = await card(page).boundingBox()
  expect(box?.x).toBeGreaterThanOrEqual(0)
  expect(box?.y).toBeGreaterThanOrEqual(0)
  expect(await card(page).evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
  await nice(page).click()
  await expect(card(page)).toHaveCount(0)
})
