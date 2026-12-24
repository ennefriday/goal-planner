import type { Page } from '@playwright/test'
import { openPage } from '../settings/open'
import { goTo, signIn } from '../signed-in'
import {
  button,
  expect,
  field,
  made,
  press,
  profileOf,
  Q,
  reopen,
  skip,
  TODAY,
  test,
  title,
  write,
} from './open'

/** Notes every title that was on the screen, however short. */
async function noteTitles(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<string>()
    Object.assign(window, { seen })
    new MutationObserver(() => {
      for (const { textContent } of document.querySelectorAll('h1')) seen.add(textContent ?? '')
    }).observe(document, { childList: true, subtree: true })
  })
  return () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])
}

const daily = { starts_on: '2026-12-01', type: 'daily' }

test('someone who has things never sees it, and that is remembered', async ({
  page,
  server,
  me,
}) => {
  await page.clock.setFixedTime(`${TODAY}T09:00:00`)
  const habit_id = server.save(me, 'habits', { name: 'Read' })
  server.save(me, 'habit_schedules', { habit_id, ...daily })
  const seen = await noteTitles(page)
  await page.goto('/')
  await expect(button(page, /^Read/)).toBeVisible()
  await expect.poll(() => profileOf(server, me)?.onboarding_done_at).toBeTruthy()
  expect(profileOf(server, me)?.onboarding_step).toBeNull()
  expect(await seen()).not.toContain(Q.areas)
  // Nor by its address, nor a hint after it.
  await page.goto('/welcome')
  await expect(page).toHaveURL('/')
  await expect(title(page, 'Today')).toBeVisible()
  await expect(button(page, 'No more hints')).toHaveCount(0)
  expect(await seen()).not.toContain(Q.areas)
})

for (const [what, table, fields] of [
  [
    'a journal entry',
    'journal_entries',
    { day: '2024-01-01', title: 'Old', body: {}, plain_text: 'x' },
  ],
  ['a deleted goal', 'goals', { title: 'Old', deleted_at: '2026-12-20T10:00:00.000Z' }],
] as const) {
  test(`only ${what} is enough`, async ({ page, server, me }) => {
    server.save(me, table, fields)
    const seen = await noteTitles(page)
    await page.goto('/')
    await expect(title(page, 'Today')).toBeVisible()
    await expect.poll(() => profileOf(server, me)?.onboarding_done_at).toBeTruthy()
    expect(await seen()).not.toContain(Q.areas)
  })
}

test('a new user never sees Today first', async ({ page, open }) => {
  const seen = await noteTitles(page)
  await open()
  expect(await seen()).not.toContain('Today')
})

test('it isn’t shown on a second device, begun or finished', async ({
  page,
  open,
  server,
  me,
  browser,
}) => {
  await open()
  await press(page, 'Skip')
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await expect(title(page, Q.habit)).toBeVisible()
  const goals = () =>
    [...server.data.account(me.id).rows.values()].filter((r) => r.table === 'goals')
  await expect.poll(() => goals().length).toBe(1)

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin })
  const other = await context.newPage()
  await server.serve(other)
  await signIn(other, server, me as Parameters<typeof signIn>[2])
  const seen = await noteTitles(other)
  await other.goto('/')
  await expect(title(other, 'Today')).toBeVisible()
  await expect.poll(() => profileOf(server, me)?.onboarding_done_at).toBeTruthy()
  expect(await seen()).not.toContain(Q.areas)
  await context.close()

  // The first device isn't thrown out of the step it is on.
  await write(page, Q.habit, 'Walk')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  await press(page, 'Not now')
  await expect(button(page, /^Walk/)).toBeVisible()
})

test('seeing it again, from Settings, only adds', async ({ page, open, server, me }) => {
  await open()
  await skip(page, Q.areas)
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await press(page, 'Not now')
  await expect(title(page, 'Today')).toBeVisible()
  await expect.poll(() => profileOf(server, me)?.onboarding_done_at).toBeTruthy()
  const before = profileOf(server, me)

  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await press(page, 'See the welcome again')
  // Closing the app ends it: it never comes by itself.
  await expect(title(page, Q.areas)).toBeVisible()
  await reopen(page)
  await expect(title(page, 'Today')).toBeVisible()

  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await press(page, 'See the welcome again')
  await skip(page, Q.areas)
  await expect(field(page)).toHaveValue('')
  await write(page, Q.goal, 'climb a hill')
  await press(page, 'Next')
  await expect(title(page, Q.habit)).toBeVisible()
  await press(page, 'Not now')
  // Back to where it was opened.
  await expect(page).toHaveURL('/settings/about')

  await press(page, 'See the welcome again')
  await skip(page, Q.areas)
  await expect(field(page)).toHaveValue('')
  await skip(page, Q.goal)
  await skip(page, Q.habit)
  await expect(title(page, Q.empty)).toBeVisible()
  await press(page, 'Open today')
  await expect(page).toHaveURL('/')
  await page.goBack()
  await expect(page).toHaveURL('/settings/about')
  expect((await made(page)).goals.sort()).toEqual(['Climb a hill', 'See the sea'])
  expect(profileOf(server, me)).toEqual(before)
})
