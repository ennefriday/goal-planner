import { restart } from '../habits/open'
import { block, expect, habitId, readAll, saveLife, test } from './open'

const week = (from: number) => Array.from({ length: 7 }, (_, i) => from + i)

test('lists each habit with what it kept and its streaks, the best first', async ({
  page,
  openApp,
}) => {
  // Last week was 14 to 20 December: nine to three days ago.
  const habits = [
    { id: habitId(1), name: 'Read', area: 'education', age: 60, done: [1, 2, 3, 4, 9] },
    { id: habitId(2), name: 'Pray', area: 'spiritual', age: 60, done: [...week(3), 1, 2] },
    {
      id: habitId(3),
      name: 'Rent',
      age: 60,
      schedule: { type: 'monthly', timesPerPeriod: 1 },
      done: [25],
    },
  ]
  await openApp(page, habits, '/progress?on=2026-12-16')
  await readAll(page)
  const rows = block(page, 'Habits').getByRole('link')
  await expect(rows).toHaveText([/^Pray100%/, /^Read43%/, /^Rent/])
  await expect(rows.nth(0)).toContainText('9 day streak')
  await expect(rows.nth(0)).toContainText('Your best')
  await expect(rows.nth(1)).toContainText('4 day streak')
  // Ten of fourteen. Rent asks for a month, not for this week.
  await expect(block(page, 'Habits')).toContainText('71% of what was planned')
  await expect(block(page, 'Habits').getByRole('heading', { level: 3 })).toHaveText(
    'Too little to say yet',
  )
  await rows.nth(1).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Read' })).toBeVisible()
  await page.goBack()
  await expect(page.getByText(/^14.*20 Dec$/)).toBeVisible()
})

test('an archived habit stays in the weeks it was part of', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page, [{ id: habitId(1), name: 'Old', age: 60, done: week(3) }], '/progress')
  server.save(me, 'habits', { archived_at: '2026-12-21T10:00:00Z' }, habitId(1))
  await restart(page)
  await expect(block(page, 'Habits')).toContainText('Your habits show up here.')
  await page.getByRole('button', { name: 'Earlier' }).click()
  await expect(block(page, 'Habits').getByRole('link', { name: 'Old' })).toContainText('100%')
})

test('shows the first few of many habits, and all on request', async ({ page, openApp }) => {
  const habits = Array.from({ length: 9 }, (_, n) => ({
    id: habitId(n + 1),
    name: `Habit ${n + 1}`,
    age: 30,
    done: week(3).slice(0, 7 - (n % 7)),
  }))
  await openApp(page, habits, '/progress?on=2026-12-16')
  await readAll(page)
  const list = block(page, 'Habits')
  await expect(list.getByRole('link')).toHaveCount(6)
  await list.getByRole('button', { name: 'Show all 9' }).click()
  await expect(list.getByRole('link')).toHaveCount(9)
  await list.getByRole('button', { name: 'Show fewer' }).click()
  await expect(list.getByRole('link')).toHaveCount(6)
})

test('each life area is as large as its share', async ({ page, openApp }) => {
  const habits = [
    { id: habitId(1), name: 'Pray', area: 'spiritual', age: 30, done: [3, 4, 5, 6, 7, 8] },
    { id: habitId(2), name: 'Run', area: 'health', age: 30, done: [3, 4, 5] },
    { id: habitId(3), name: 'Sort things', age: 30, done: [3] },
  ]
  await openApp(page, habits, '/progress?on=2026-12-16')
  await readAll(page)
  const tiles = block(page, 'Life areas').getByRole('listitem')
  await expect(tiles).toHaveText([/Spiritual.*6|6.*Spiritual/, /3/, /No area/])
  const sizes = await tiles.evaluateAll((all) =>
    all.map((tile) => {
      const { width, height } = tile.getBoundingClientRect()
      // The gap belongs to the share.
      return (width + 4) * (height + 4)
    }),
  )
  const all = sizes.reduce((a, b) => a + b, 0)
  expect(sizes.map((size) => Math.round((size / all) * 100))).toEqual([60, 30, 10])
})

test('areas too small to read share a tile that lists them', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveLife(server, me, { days: 200 })
  await openApp(page, [], '/progress?unit=year')
  await page.setViewportSize({ width: 390, height: 844 })
  const areas = block(page, 'Life areas')
  await areas.scrollIntoViewIfNeeded()
  await readAll(page)
  const more = areas.getByRole('button', { name: /more/ })
  const count = Number((await more.innerText()).match(/(\d+) more/)?.[1])
  // Nothing is lost: ten areas, one of their own and "No area".
  expect((await areas.getByRole('listitem').count()) - 1 + count).toBe(12)
  await more.click()
  const sheet = page.getByRole('dialog', { name: `${count} more areas` })
  await expect(sheet.getByRole('listitem')).toHaveCount(count)
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(more).toBeFocused()
})
