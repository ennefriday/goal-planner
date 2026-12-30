/** The few things that must work in the engine of an iPhone. In Chromium they run as well, so a failure can be tried. */
import type { Page } from '@playwright/test'
import { onToday, openForm } from '../habits/open'
import { title as entryTitle, paper, styles } from '../journal/open'
import { press, Q, skip, title, write } from '../onboarding/open'
import { addHabit, PRAY, rowsOf } from '../phone'
import { screenIsHere } from '../settings/open'
import { goTo, signIn, welcomed } from '../signed-in'
import { fromHomeScreen } from './phones'
import { expect, isKept, test } from './site'

const NOON = new Date('2026-12-23T11:00:00Z')

/** Signed in, with one habit, on the home screen of an iPhone. */
async function open(page: Page, server: Parameters<typeof welcomed>[0], path = '/') {
  const me = server.auth.addUser('me@example.com', 'secret words')
  welcomed(server, me)
  await fromHomeScreen(page)
  await page.clock.setSystemTime(NOON)
  await signIn(page, server, me)
  await page.goto('/')
  await screenIsHere(page)
  await addHabit(page, server, me, { id: PRAY, name: 'Pray' })
  if (path !== '/') await page.goto(path)
  return me
}
const ticks = async (page: Page) =>
  (await rowsOf(page, 'habit_logs')).filter(({ done }) => done).length

test.describe('without our service worker', () => {
  // In WebKit a test can only answer for the server while there is none.
  test.use({ serviceWorkers: 'block' })

  test('from a new account through the welcome to Today, and back in after closing', async ({
    page,
    server,
  }) => {
    await fromHomeScreen(page)
    await page.goto('/')
    await press(page, 'Use email')
    await press(page, 'New here? Create an account')
    await page.getByLabel('Email').fill('new@example.com')
    await page.getByRole('textbox', { name: 'Password' }).fill('long enough')
    await press(page, 'Create account')
    await expect(title(page, 'Check your email')).toBeVisible()
    await page.getByRole('textbox', { name: 'Code' }).fill(server.auth.emails.at(-1)?.code ?? '')
    await press(page, 'Confirm')
    await skip(page, Q.areas)
    await skip(page, Q.goal)
    await write(page, Q.habit, 'Read')
    await press(page, 'Next')
    await press(page, 'Later today')
    await expect(title(page, Q.end)).toBeVisible()
    await press(page, 'Open today')
    await expect(onToday(page, 'Read')).toBeVisible()
    await page.reload()
    await expect(onToday(page, 'Read')).toBeVisible()
  })

  test('a tick without a connection stays, and is sent later', async ({ page, server }) => {
    const me = await open(page, server)
    server.down = true
    await onToday(page, 'Pray').click()
    await expect.poll(() => ticks(page)).toBe(1)
    await page.reload()
    await expect(onToday(page, 'Pray')).toHaveAttribute('aria-pressed', 'true')
    const sent = () =>
      [...server.data.account(me.id).rows.values()].filter(({ table }) => table === 'habit_logs')
    expect(sent()).toHaveLength(0)
    server.down = false
    await page.reload()
    await expect.poll(() => sent().length).toBe(1)
  })

  test('the journal writes, styles and keeps', async ({ page, server }) => {
    await open(page, server, '/journal/new')
    await paper(page).click()
    await page.keyboard.type('A quiet day')
    await styles(page).getByRole('button', { name: 'List', exact: true }).click()
    await expect(paper(page).locator('li')).toHaveText('A quiet day')
    await styles(page).getByRole('button', { name: 'Undo typing' }).click()
    await entryTitle(page).fill('Wednesday')
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    await page.reload()
    await expect(entryTitle(page)).toHaveValue('Wednesday')
    await expect(paper(page)).toContainText('A quiet day')
  })

  test('the calendar turns its pages', async ({ page, server }) => {
    await open(page, server, '/calendar')
    const month = page.getByRole('main').getByRole('status').first()
    await expect(month).toHaveText('December')
    await page.getByRole('button', { name: 'Next month' }).click()
    await expect(month).toHaveText(/January/)
    await page.goBack()
    await page.goto('/calendar')
    await page
      .getByRole('grid')
      .getByRole('button', { name: /^Friday 25/ })
      .click()
    await expect(page.getByRole('heading', { name: 'Friday 25 December' })).toBeVisible()
  })

  test('Back closes a sheet first, and then goes back', async ({ page, server }) => {
    await open(page, server, '/habits')
    await page
      .getByRole('button', { name: /^(Add|New) (a )?habit$/ })
      .filter({ visible: true })
      .first()
      .waitFor()
    const form = await openForm(page)
    await page.goBack()
    await expect(form).toHaveCount(0)
    await expect(title(page, 'Habits')).toBeVisible()
    await goTo(page, 'Goals')
    await expect(title(page, 'Goals')).toBeVisible()
    await page.goBack()
    await expect(title(page, 'Habits')).toBeVisible()
  })

  test('no field makes the phone zoom in, and nothing is wider than the screen', async ({
    page,
    server,
  }) => {
    test.slow() // it opens eight pages
    await open(page, server)
    const width = page.viewportSize()?.width
    const check = async (place: string) => {
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('input, textarea, select, [contenteditable="true"]')]
          .filter((field) => !field.matches('[type="checkbox"], [type="radio"], [type="range"]'))
          .filter((field) => Number.parseFloat(getComputedStyle(field).fontSize) < 16)
          .map((field) => field.outerHTML.slice(0, 200)),
      )
      expect(small, place).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth), place).toBe(width)
    }
    for (const path of [
      '/goals',
      '/goals/tasks',
      `/habits/${PRAY}`,
      '/routines',
      '/settings/reminders',
      '/settings/day',
      '/journal/new',
    ]) {
      await page.goto(path)
      await screenIsHere(page)
      await check(path)
    }
    await page.goto('/goals/tasks')
    await page.getByRole('main').getByRole('button', { name: 'Search' }).click()
    await page.getByRole('combobox', { name: 'Search' }).fill('pray')
    await expect(page.getByRole('option').filter({ hasText: 'Pray' })).toBeVisible()
    await check('Search')
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
    const sheet = page.getByRole('dialog', { name: 'Add a task' })
    await sheet.getByLabel('Name').fill('Call Ada')
    await sheet.getByRole('button', { name: /^(When|Date)/ }).click()
    await expect(sheet.getByLabel('Date', { exact: true })).toBeVisible()
    await check('Add a task')
  })
})

test('opens without a connection, with what was there', async ({ page, server, site }) => {
  // In WebKit a test can't answer for the server any more once a service worker runs. So that one comes second.
  site.hasWorker = false
  await open(page, server)
  site.hasWorker = true
  await page.reload()
  await isKept(page)
  await page.reload()
  await expect(onToday(page, 'Pray')).toBeVisible()
  site.down = true
  server.down = true
  await page.goto('/habits')
  await expect(page.getByRole('list', { name: 'Your habits' })).toContainText('Pray')
  await page.goto('/progress')
  await expect(title(page, 'Progress')).toBeVisible()
})
