// biome-ignore-all lint: a tool, not a test. Progress, its parts one by one, and the look back at a week.
import { fixedId } from '../../../../packages/data/src/ids'
import { habitId } from './life'
import { onPhone, ready, settled, shoot, tall, test } from './shoot'

onPhone()

const block = (page: any, name: string) => page.getByRole('region', { name, exact: true })
/** Charts draw themselves in once they come near, so the whole page is made visible first. */
async function all(page: any) {
  await tall(page)
  await page.waitForTimeout(2500)
  await ready(page)
}

for (const unit of ['week', 'month', 'year'])
  test(`progress-${unit}-long`, async ({ page, film }) => {
    await film({ path: `/progress?unit=${unit}`, life: { done: 7 } })
    await all(page)
    await shoot(page, `progress-${unit}-long`, { long: true })
  })

const BLOCKS: [name: string, title: string, unit: string][] = [
  ['block-done', 'Done', 'month'],
  ['block-year', 'The year', 'year'],
  ['block-habits', 'Habits', 'month'],
  ['block-goals', 'Goals', 'month'],
  ['block-tasks', 'Tasks', 'month'],
  ['block-mood', 'Mood', 'month'],
  ['block-areas', 'Life areas', 'month'],
  ['block-badges', 'Badges', 'month'],
]
for (const [name, title, unit] of BLOCKS)
  test(name, async ({ page, film }) => {
    await film({ path: `/progress?unit=${unit}`, life: { done: 7 } })
    await all(page)
    await shoot(page, name, { only: block(page, title) })
  })

test('block-year-habit', async ({ page, film }) => {
  await film({ path: '/progress?unit=year', life: { done: 7 } })
  await all(page)
  await block(page, 'The year')
    .getByRole('button', { name: /All habits/ })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Read 20 minutes/ })
    .click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.waitForTimeout(2000)
  await ready(page)
  await shoot(page, 'block-year-habit', { only: block(page, 'The year') })
})

const SUNDAY = '2026-12-27'

test('the week looked back on', async ({ page, film, server, me }) => {
  await film({
    day: SUNDAY,
    time: '19:00',
    life: { done: 7 },
    // The rest of the week after the Wednesday of the other pictures.
    also: () => {
      const at = (day: string) => `${day}T18:00:00Z`
      for (const [n, days] of [
        [1, [24, 25, 26, 27]],
        [2, [24, 25, 27]],
        [3, [24, 26]],
        [4, [24, 25, 26, 27]],
        [5, [25]],
        [6, [27]],
        [7, [24, 26, 27]],
      ] as const)
        for (const date of days) {
          const day = `2026-12-${date}`
          const log = { habit_id: habitId(n), day, done: true, amount: n === 2 ? 8 : null }
          server.save(me, 'habit_logs', log, fixedId('habit_logs', habitId(n), day), at(day))
        }
      for (const [date, title] of [
        [24, 'Send the race form'],
        [26, 'Clean the running shoes'],
      ] as const) {
        const day = `2026-12-${date}`
        server.save(
          me,
          'tasks',
          { title, status: 'done', completed_day: day, completed_at: at(day) },
          undefined,
          at(day),
        )
      }
      const check = {
        day: SUNDAY,
        mood: 4,
        win: 'Ran to the river and back',
        evening_at: at(SUNDAY),
      }
      server.save(me, 'check_ins', check, fixedId('check_ins', me.id, SUNDAY), at(SUNDAY))
    },
  })
  const card = page.getByRole('region', { name: 'Your week' })
  await card.waitFor()
  await page.waitForTimeout(1200)
  await ready(page)
  await shoot(page, 'review-card', { at: { 'card:Your week': card } })
  await card.getByRole('link').click()
  await page.getByRole('heading', { level: 1, name: /week/i }).waitFor()
  await page.waitForTimeout(2500)
  await ready(page)
  await shoot(page, 'review-open', { long: true })
})

test('badge-open', async ({ page, film }) => {
  await film({ path: '/progress', life: { done: 7 } })
  await all(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const badge = block(page, 'Badges').getByRole('button', { name: /30 days, earned/ })
  await badge.scrollIntoViewIfNeeded()
  await badge.click()
  await page.getByRole('dialog').waitFor()
  await page.waitForTimeout(1200)
  await settled(page)
  await shoot(page, 'badge-open')
})
