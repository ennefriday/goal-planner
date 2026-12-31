// biome-ignore-all lint: a tool, not a test. Progress, its parts one by one, and the look back at a week.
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
