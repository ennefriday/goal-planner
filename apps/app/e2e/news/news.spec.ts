import { PIN, setPin, typePin } from '../journal/open'
import { signIn } from '../signed-in'
import {
  bell,
  day,
  daysAgo,
  dot,
  expect,
  id,
  LONG,
  openNews,
  row,
  rows,
  saveNews,
  TODAY,
  test,
} from './open'

test('has nothing to say on an empty app', async ({ page, openApp }) => {
  await openApp(page)
  await expect(bell(page)).toHaveAccessibleName('News')
  await openNews(page)
  await expect(page.getByText('Nothing new.')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
})

test('lists each kind under its day, and a dot goes once it was opened', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveNews({ server, me })
  await openApp(page)
  await expect(bell(page)).toHaveAccessibleName('News, something new')
  await expect(dot(page)).toBeVisible()
  await openNews(page)

  await expect(day(page, 'Today').getByRole('listitem')).toContainText([
    /Paint the kitchen.*Goal completed/,
  ])
  await expect(row(page, 'Hand in the last paper')).toContainText('Milestone due tomorrow')
  await expect(row(page, 'Finish the course')).toContainText('Goal due in 7 days')
  await expect(row(page, LONG)).toContainText('Goal was due 20 Dec')
  await expect(day(page, 'Yesterday').getByRole('button')).toContainText('Badge earned')
  await expect(row(page, 'The long walk')).toContainText('Two versions to compare')
  await expect(rows(page)).toHaveCount(6)
  // Someone who never looked before has only today's and yesterday's marked.
  await expect(row(page, 'Paint the kitchen')).toContainText('New')
  await expect(row(page, 'The long walk')).not.toContainText('New')

  await expect
    .poll(() => server.data.account(me.id).get('profiles', me.id)?.news_seen_at)
    .toBeTruthy()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(bell(page)).toHaveAccessibleName('News')
  await expect(dot(page)).toHaveCount(0)
})

test('marks what came since the last look, such as a deadline of this morning', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveNews({ server, me })
  server.save(me, 'profiles', { news_seen_at: `${daysAgo(1)}T20:00:00Z` }, me.id)
  server.save(
    me,
    'goals',
    { title: 'Send the form', status: 'in_progress', target_date: TODAY, progress_mode: 'steps' },
    id(9),
    `${daysAgo(9)}T08:00:00Z`,
  )
  await openApp(page)
  await expect(dot(page)).toBeVisible()
  await openNews(page)
  await expect(row(page, 'Send the form')).toContainText('Goal due today')
  await expect(row(page, 'Send the form')).toContainText('New')
  await expect(row(page, 'Hand in the last paper')).toContainText('New')
  // Earned the morning before the last look.
  await expect(row(page, 'Badge earned')).not.toContainText('New')
})

test('each row opens its item, and Back returns to the same place with its marks', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveNews({ server, me })
  await openApp(page)
  await openNews(page)
  await row(page, 'Badge earned').click()
  const badge = page.getByRole('dialog')
  await expect(badge).toBeVisible()
  await page.goBack()
  await expect(badge).toHaveCount(0)

  await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 420 })
  for (const [name, path] of [
    ['Paint the kitchen', /\/goals\/00000000/],
    ['Hand in the last paper', /\/goals\/milestones\//],
    ['The long walk', /\/journal\/00000000/],
  ] as const) {
    await row(page, name).scrollIntoViewIfNeeded()
    const at = await page.evaluate(() => scrollY)
    await row(page, name).click()
    await expect(page).toHaveURL(path)
    await page.goBack()
    await expect(row(page, name)).toBeVisible()
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(at)
    // Still the same visit: what was new stays marked.
    await expect(row(page, 'Paint the kitchen')).toContainText('New')
  }
})

test('offers the week on its last evening', async ({ page, openApp, server, me }) => {
  server.save(me, 'tasks', {
    title: 'Call home',
    status: 'done',
    completed_day: daysAgo(2),
    completed_at: `${daysAgo(2)}T10:00:00Z`,
  })
  await openApp(page)
  await page.clock.setFixedTime('2026-12-27T19:00:00+01:00')
  await page.goto('/')
  await expect(dot(page)).toBeVisible()
  await openNews(page)
  await expect(row(page, 'Your week')).toContainText('21 – 27 December')
  await row(page, 'Your week').click()
  await expect(page).toHaveURL(/\/review$/)
})

test('a new thing from another device brings the dot, and seeing it there clears it here', async ({
  page,
  openApp,
  server,
  me,
  browser,
}) => {
  await openApp(page)
  await openNews(page)
  await expect
    .poll(() => server.data.account(me.id).get('profiles', me.id)?.news_seen_at)
    .toBeTruthy()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(dot(page)).toHaveCount(0)

  const later = new Date(Date.now() + 60_000).toISOString()
  server.save(me, 'goals', { title: 'Paint', status: 'completed', completed_at: later })
  const sync = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await sync()
  await expect(dot(page)).toBeVisible()
  // It rings once as the dot appears.
  await expect(bell(page)).toHaveAttribute('data-ring', 'true')

  const other = await browser.newContext()
  const laptop = await other.newPage()
  await server.serve(laptop)
  await signIn(laptop, server, me)
  await laptop.clock.setFixedTime(`${TODAY}T09:05:00+01:00`)
  await laptop.goto(new URL('/', page.url()).href)
  await openNews(laptop)
  await expect(row(laptop, 'Paint')).toBeVisible()
  await expect
    .poll(() => Date.parse(String(server.data.account(me.id).get('profiles', me.id)?.news_seen_at)))
    .toBeGreaterThanOrEqual(Date.parse(later))
  await other.close()
  await sync()
  await expect(dot(page)).toHaveCount(0)
})

test('with the journal locked it names no entry', async ({ page, openApp, server, me }) => {
  saveNews({ server, me })
  await openApp(page)
  await setPin(page, PIN)
  await page.reload()
  await page.goto('/news')
  await expect(row(page, 'Two versions to compare')).toContainText('Journal entry')
  await expect(page.getByText('The long walk')).toHaveCount(0)
  await row(page, 'Two versions to compare').click()
  await typePin(page, PIN)
  await expect(page).toHaveURL(/\/journal\//)
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('works offline, and tells the server when it can', async ({
    page,
    openApp,
    server,
    me,
    context,
  }) => {
    saveNews({ server, me })
    await openApp(page)
    await expect(dot(page)).toBeVisible()
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await openNews(page)
    await expect(rows(page)).toHaveCount(6)
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(dot(page)).toHaveCount(0)
    expect(server.data.account(me.id).get('profiles', me.id)?.news_seen_at).toBeFalsy()
    await context.setOffline(false)
    await expect
      .poll(() => server.data.account(me.id).get('profiles', me.id)?.news_seen_at)
      .toBeTruthy()
  })
})
