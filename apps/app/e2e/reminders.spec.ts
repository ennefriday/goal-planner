import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { addHabit, onAndroid, type PhoneOptions, PRAY, rowsOf } from './phone'
import { openPage } from './settings/open'
import { expect, test } from './signed-in'

// Noon in Lagos, on a Wednesday.
const NOON = new Date('2026-12-23T11:00:00Z')
test.use({ timezoneId: 'Africa/Lagos', locale: 'en-GB' })

const section = (page: Page) => page.getByRole('region', { name: 'Notifications', exact: true })
const mainSwitch = (page: Page) => section(page).getByRole('switch', { name: 'All notifications' })
const openHabits = (page: Page) =>
  section(page).getByRole('button', { name: 'Habit options' }).click()
const openTest = (page: Page) =>
  section(page).getByRole('button', { name: 'Send a test', exact: true }).click()
/** What is set about habits. The other types are in reminders/types.spec.ts. */
const planned = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.phone.records)
      .filter(({ extra }) => ['habit', 'general'].includes(extra.slots[0]?.type ?? ''))
      .filter((each) => Date.parse(each.extra.at) > Date.now())
      .sort((a, b) => a.extra.at.localeCompare(b.extra.at)),
  )
const logs = async (page: Page) =>
  (await rowsOf(page, 'habit_logs')).map(({ habitId, day, done }) => ({ habitId, day, done }))
/** Waits until a setting is on the phone, not only on the screen. */
const saved = (page: Page, setting: Record<string, unknown>) =>
  expect
    .poll(() => rowsOf(page, 'notification_settings'))
    .toContainEqual(expect.objectContaining(setting))
/** Days and hours of what is planned next, in UTC. */
const next = async (page: Page, count: number) =>
  (await planned(page)).slice(0, count).map((each) => each.extra.at.slice(5, 16))

async function openSettings(page: Page, options?: PhoneOptions) {
  await page.clock.setSystemTime(NOON)
  await onAndroid(page, options)
  await page.goto('/settings/reminders')
  await expect(section(page)).toBeVisible()
}

test.describe('settings', () => {
  test('asks for permission only when tapped, then shows the rest', async ({ page }) => {
    await openSettings(page, { display: 'prompt', exact: false })
    const allow = section(page).getByRole('button', { name: 'Allow notifications' })
    await expect(allow).toBeVisible()
    const test = section(page).getByRole('button', { name: 'Send a test', exact: true })
    await expect(test).toHaveCount(0)
    expect(await page.evaluate(() => window.phone.calls)).not.toContain('requestPermissions')

    await allow.click()
    await expect(section(page)).toContainText('up to an hour late')
    await section(page).getByRole('button', { name: 'Allow exact time' }).click()
    await expect(section(page)).toContainText('On, at the exact time')
    await expect(test).toBeVisible()
  })

  test('shows the way out when notifications are blocked', async ({ page }) => {
    await openSettings(page, { display: 'denied' })
    await expect(section(page)).toContainText('Blocked on this phone.')
    await expect(section(page)).toContainText('Apps, Goalwren, Notifications')
    await expect(section(page).getByRole('button', { name: /^Allow/ })).toHaveCount(0)
  })

  test('keeps the time, the follow-ups and the switch after a restart', async ({ page }) => {
    await openSettings(page)
    await openHabits(page)
    const time = section(page).getByLabel('Time for habits without one')
    await expect(time).toHaveValue('20:00')
    await time.fill('07:30')
    await section(page).getByRole('radio', { name: 'Once' }).check()
    await expect(section(page)).toContainText('15 minutes later.')
    await saved(page, { type: 'habits', time: '07:30', followUps: 1 })
    await page.reload()
    await openHabits(page)
    await expect(time).toHaveValue('07:30')
    await expect(section(page).getByRole('radio', { name: 'Once' })).toBeChecked()

    // There is always a time, so clearing it changes nothing.
    await time.fill('')
    await time.blur()
    await expect(time).toHaveValue('07:30')

    const all = mainSwitch(page)
    await all.click()
    await expect(time).toHaveCount(0)
    await saved(page, { type: 'all', enabled: false })
    await page.reload()
    await expect(all).not.toBeChecked()
  })

  test('sends a test reminder and lists it', async ({ page }) => {
    await openSettings(page)
    await openTest(page)
    await section(page).getByRole('radio', { name: '5 min' }).check()
    await section(page).getByRole('button', { name: 'Send a test reminder' }).click()
    await expect(section(page).getByRole('list', { name: 'Test reminders' })).toContainText('12:05')
    await expect(section(page)).toContainText('Close the app to test it.')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`has no automatic accessibility problems, ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      const check = async () => {
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze()
        expect(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
        ).toEqual([])
      }
      // Tall enough for all of it, because what is half scrolled away can't be measured.
      await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 2400 })
      await openSettings(page, { exact: false })
      await openHabits(page)
      await section(page).getByRole('switch', { name: 'Quiet hours' }).click()
      await openTest(page)
      await section(page).getByRole('button', { name: 'Send a test reminder' }).click()
      await expect(section(page).getByRole('list', { name: 'Test reminders' })).toBeVisible()
      await check()
      await section(page).getByRole('button', { name: 'Reminders not arriving?' }).click()
      await expect(page.getByRole('dialog')).toContainText('Never sleeping apps')
      await check()
    })
  }

  test('fits a small phone with large text', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await openSettings(page, { exact: false })
    await openHabits(page)
    await section(page).getByRole('switch', { name: 'Quiet hours' }).click()
    await openTest(page)
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    await expect(section(page).getByRole('button', { name: 'Allow exact time' })).toBeVisible()
    // Every control is inside the page, not only the page itself.
    const right = await section(page)
      .locator('input, button')
      .evaluateAll((all) => Math.max(...all.map((each) => each.getBoundingClientRect().right)))
    expect(right).toBeLessThanOrEqual(320)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
})

test.describe('habit reminders', () => {
  test('are set for seven days, and follow the settings', async ({ page, server, me }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await expect
      .poll(() => next(page, 4))
      .toEqual(['12-23T17:00', '12-23T17:15', '12-23T17:45', '12-24T17:00'])
    expect(await planned(page)).toHaveLength(21)
    expect((await planned(page))[0]).toMatchObject({ title: 'Pray', body: 'It’s time.' })

    await openHabits(page)
    await section(page).getByRole('radio', { name: 'No', exact: true }).check()
    await expect.poll(async () => (await planned(page)).length).toBe(7)
    await mainSwitch(page).click()
    await expect.poll(async () => (await planned(page)).length).toBe(0)
  })

  test('move on when the app comes back on another day, or in another time zone', async ({
    page,
    server,
    me,
  }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    const comeBack = () =>
      page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    const last = async () => (await planned(page)).at(-1)?.extra.at.slice(5, 16)
    await expect.poll(last).toBe('12-29T17:45')
    await page.clock.setSystemTime(new Date('2026-12-24T11:00:00Z'))
    await comeBack()
    await expect.poll(last).toBe('12-30T17:45')

    // The browser can't change its zone while a page is open, so the page is told another one.
    await page.evaluate(() => {
      const Real = Intl.DateTimeFormat
      // Not an arrow function, as some code calls it with `new`.
      function Moved(locale?: string, options?: Intl.DateTimeFormatOptions) {
        return new Real(locale, { timeZone: 'America/New_York', ...options })
      }
      Object.assign(Intl, { DateTimeFormat: Moved })
    })
    await comeBack()
    await expect.poll(() => next(page, 1)).toEqual(['12-24T23:00'])
  })

  test('Done on a notification opens the closed app and ticks the right day, once', async ({
    page,
    server,
    me,
  }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    // Yesterday evening's reminder, answered now.
    const slot = { habitId: PRAY, day: '2026-12-22', time: '18:00' }
    const notification = {
      id: 5,
      title: 'Pray',
      body: 'It’s time.',
      extra: { at: '2026-12-22T17:00:00.000Z', slot, exact: true },
    }
    await onAndroid(page, { openedBy: { actionId: 'done', notification } })
    await page.goto('/')
    const ticked = [{ habitId: PRAY, day: '2026-12-22', done: true }]
    await expect.poll(() => logs(page)).toEqual(ticked)
    // Today is still open, so today's reminders stay.
    await expect.poll(() => next(page, 1)).toEqual(['12-23T17:00'])

    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'done', notification })
    await page.reload()
    await expect.poll(() => next(page, 1)).toEqual(['12-23T17:00'])
    expect(await logs(page)).toEqual(ticked)
  })

  test('Done today cancels what is left of today', async ({ page, server, me }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await page.clock.setSystemTime(new Date('2026-12-23T17:01:00Z'))
    await page.reload()
    await expect.poll(() => next(page, 2)).toEqual(['12-23T17:15', '12-23T17:45'])
    const slot = { habitId: PRAY, day: '2026-12-23', time: '18:00' }
    const extra = { at: '2026-12-23T17:00:00.000Z', slot, exact: true }
    const notification = { id: 5, title: 'Pray', body: '', extra }
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'done', notification })
    await expect.poll(() => next(page, 1)).toEqual(['12-24T17:00'])
  })

  test('Snooze comes ten minutes later instead of the follow-ups', async ({ page, server, me }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await page.clock.setSystemTime(new Date('2026-12-23T17:01:00Z'))
    await page.reload()
    await expect.poll(() => next(page, 1)).toEqual(['12-23T17:15'])
    const slot = { habitId: PRAY, day: '2026-12-23', time: '18:00' }
    const extra = { at: '2026-12-23T17:00:00.000Z', slot, exact: true }
    const notification = { id: 5, title: 'Pray', body: '', extra }
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'snooze', notification })
    const snoozed = ['12-23T17:11', '12-24T17:00']
    await expect.poll(() => next(page, 2)).toEqual(snoozed)
    await page.reload()
    await expect(mainSwitch(page)).toBeVisible()
    await expect.poll(() => next(page, 2)).toEqual(snoozed)
  })

  test('tapping the general reminder opens Today', async ({ page, server, me }) => {
    await openSettings(page)
    await expect(mainSwitch(page)).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Read' })
    await expect.poll(() => next(page, 1)).toEqual(['12-23T19:00'])
    expect((await planned(page))[0]).toMatchObject({
      title: 'Read',
      body: 'Still open. How was today?',
    })
    const slot = { habitId: null, day: '2026-12-22', time: '20:00' }
    const extra = { at: '2026-12-22T19:00:00.000Z', slot, exact: true }
    const notification = { id: 6, title: 'Read', body: '', extra }
    await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'tap', notification })
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  })

  test('go away with a sign-out, but not when the session only ended', async ({
    page,
    server,
    me,
  }) => {
    await openSettings(page)
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await expect.poll(async () => (await planned(page)).length).toBe(21)

    await openPage(page, 'Account')
    const syncNow = page.getByRole('button', { name: 'Sync now' })
    await expect(syncNow).toBeVisible()
    server.auth.revoke(me)
    await syncNow.click()
    await expect(page.getByText('You were signed out.')).toBeVisible()
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in again' })).toBeVisible()
    expect(await planned(page)).toHaveLength(21)
    await page.getByRole('button', { name: 'Back' }).click()

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
    expect(await planned(page)).toEqual([])
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
    expect(await planned(page)).toEqual([])
  })
})
