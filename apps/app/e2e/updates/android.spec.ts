import AxeBuilder from '@axe-core/playwright'
import type { Page, Request } from '@playwright/test'
import app from '../../package.json' with { type: 'json' }
import type { FakeSupabase } from '../fake-supabase'
import { settled } from '../habits/open'
import { openNews } from '../news/open'
import { onAndroid, PRAY } from '../phone'
import { openPage } from '../settings/open'
import { expect, goTo, test } from '../signed-in'

/** The build of these tests asks this address, which nobody can ever have (playwright.config.ts). */
const PAGE = 'https://goalwren.invalid'
const REAL = 'app.goalwren.mobile'
const NEXT = '9.1.0'

/** Our page, with this answer. Gives everything that was asked of it. */
async function answer(page: Page, body: unknown, status = 200) {
  const asked: Request[] = []
  await page.route(`${PAGE}/**`, (route) => {
    asked.push(route.request())
    if (route.request().isNavigationRequest())
      return route.fulfill({ contentType: 'text/html', body: '<h1>The page</h1>' })
    const headers = { 'access-control-allow-origin': '*' }
    return route.fulfill({ status, headers, json: body as object })
  })
  return asked
}

/** One habit, and a clock that runs and can be moved on. */
async function open(page: Page, server: FakeSupabase, me: { id: string }, time = '14:00:00') {
  server.save(me, 'habits', { name: 'Pray' }, PRAY)
  server.save(me, 'habit_schedules', { habit_id: PRAY, starts_on: '2026-01-01', type: 'daily' })
  await page.clock.install({ time: `2026-12-23T${time}` })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
}
const later = (page: Page) => page.clock.fastForward(6000)
const line = (page: Page) => page.getByRole('link', { name: 'A new version is ready' })
const block = (page: Page) => page.getByRole('status').filter({ hasText: 'A new version is ready' })

test('Today says it once, and a tap opens the page', async ({ page, server, me }) => {
  await onAndroid(page, { appId: REAL })
  const asked = await answer(page, { version: NEXT, android: { file: 'x' } })
  await open(page, server, me)
  await expect(line(page)).toHaveCount(0)
  await later(page)
  await expect(line(page)).toHaveAttribute('href', `${PAGE}/#get`)

  // Nothing about the person or the app goes along.
  expect(asked).toHaveLength(1)
  expect(asked[0]?.url()).toBe(`${PAGE}/download/latest.json`)
  expect(asked[0]?.method()).toBe('GET')
  const sent = await asked[0]?.allHeaders()
  expect(Object.keys(sent ?? {})).not.toEqual(
    expect.arrayContaining([expect.stringMatching(/cookie|referer|authorization|apikey|x-/)]),
  )

  await line(page).click()
  await expect(page.getByRole('heading', { name: 'The page' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
  await expect(line(page)).toHaveCount(0)
  await openNews(page)
  await expect(block(page)).toContainText(NEXT)
})

test('put away, it stays away until the next version, and About still has it', async ({
  page,
  server,
  me,
}) => {
  await onAndroid(page, { appId: REAL })
  await answer(page, { version: NEXT })
  await open(page, server, me)
  await later(page)
  await page.getByRole('button', { name: 'Put this away' }).click()
  await expect(line(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
  await expect(line(page)).toHaveCount(0)
  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await expect(block(page).getByRole('link', { name: 'Get it' })).toHaveAttribute(
    'href',
    `${PAGE}/#get`,
  )

  await page.unroute(`${PAGE}/**`)
  await answer(page, { version: '9.2.0' })
  await page.clock.fastForward('25:00:00')
  await goTo(page, 'Today')
  await expect(line(page)).toBeVisible()
})

test('it asks once a day, however often the app is opened', async ({ page, server, me }) => {
  await onAndroid(page, { appId: REAL })
  const asked = await answer(page, { version: app.version })
  await open(page, server, me)
  await later(page)
  await expect.poll(() => asked.length).toBe(1)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
  await page.clock.fastForward('23:00:00')
  expect(asked).toHaveLength(1)
  await page.clock.fastForward('02:00:00')
  await expect.poll(() => asked.length).toBe(2)
  // The one that is out is this one.
  await expect(line(page)).toHaveCount(0)
})

test('offline it asks nobody and says nothing, and hears of it later', async ({
  page,
  context,
  server,
  me,
}) => {
  await onAndroid(page, { appId: REAL })
  const asked = await answer(page, { version: NEXT })
  await open(page, server, me)
  await context.setOffline(true)
  await later(page)
  await expect(line(page)).toHaveCount(0)
  expect(asked).toHaveLength(0)
  await context.setOffline(false)
  await page.clock.fastForward('01:01:00')
  await expect(line(page)).toBeVisible()
})

test('it waits while the check-in asks', async ({ page, server, me }) => {
  await onAndroid(page, { appId: REAL })
  await answer(page, { version: NEXT })
  await open(page, server, me, '09:00:00')
  await later(page)
  const card = page.getByRole('region', { name: 'Check-in' })
  await expect(card).toBeVisible()
  await expect(line(page)).toHaveCount(0)
  await card.getByRole('button', { name: 'Put away for this morning' }).click()
  await expect(line(page)).toBeVisible()
})

for (const [what, body, status] of [
  ['an older version', { version: '0.9.0' }, 200],
  ['another shape', { version: '<b>9.1.0</b>' }, 200],
  ['an error', { version: NEXT }, 404],
] as const)
  test(`${what} is no news`, async ({ page, server, me }) => {
    await onAndroid(page, { appId: REAL })
    const asked = await answer(page, body, status)
    await open(page, server, me)
    await later(page)
    await expect.poll(() => asked.length).toBe(1)
    await expect(line(page)).toHaveCount(0)
  })

for (const [who, appId] of [
  ['the test app', 'app.goalwren.mobile.dev'],
  ['a browser', undefined],
] as const)
  test(`${who} never asks`, async ({ page, server, me }) => {
    if (appId) await onAndroid(page, { appId })
    const asked = await answer(page, { version: NEXT })
    await open(page, server, me)
    await page.clock.fastForward('03:00:00')
    await expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
    expect(asked).toHaveLength(0)
  })

for (const colorScheme of ['light', 'dark'] as const)
  test(`the line has no automatic accessibility problems, ${colorScheme}`, async ({
    page,
    server,
    me,
  }) => {
    await page.emulateMedia({ colorScheme })
    await onAndroid(page, { appId: REAL })
    await answer(page, { version: NEXT })
    await open(page, server, me)
    await later(page)
    await expect(line(page)).toBeVisible()
    await settled(page)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
  })
