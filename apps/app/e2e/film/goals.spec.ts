// biome-ignore-all lint: a tool, not a test. Goals, for the films.
import { goals } from './life'
import { onPhone, ready, shoot, test } from './shoot'

onPhone()

const button = (page: any, name: string | RegExp) =>
  page
    .getByRole('button', { name, exact: typeof name === 'string' })
    .filter({ visible: true })
    .first()
const part = (page: any, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })
const run = `/goals/${goals.run}`

test('goals-cards-long', async ({ page, film }) => {
  await film({ path: '/goals' })
  await shoot(page, 'goals-cards-long', { long: true })
})

test('goals-list', async ({ page, film }) => {
  await film({
    path: '/goals',
    kept: {
      'goalwren.goals.view': JSON.stringify({ state: { layout: 'list', sort: 'own' }, version: 0 }),
    },
  })
  await shoot(page, 'goals-list')
})

test('goals-filter', async ({ page, film }) => {
  await film({ path: '/goals' })
  await button(page, 'Filter and sort').click()
  await page.getByRole('dialog').waitFor()
  await shoot(page, 'goals-filter')
})

const addGoal = async (page: any) => {
  await button(page, /^Add (a )?goal$/).click()
  await page.getByRole('dialog', { name: 'Add a goal' }).waitFor()
}

test('goal-new-empty', async ({ page, film }) => {
  await film({ path: '/goals' })
  await addGoal(page)
  await shoot(page, 'goal-new-empty', {
    at: { 'field:Name': page.getByRole('dialog').getByLabel('Name') },
  })
})

test('goal-new-open', async ({ page, film }) => {
  await film({ path: '/goals' })
  await addGoal(page)
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Name').fill('Learn to swim')
  await part(page, 'Why it matters').click()
  await sheet
    .getByRole('textbox', { name: 'Why it matters' })
    .fill('So I can join the others at the lake')
  await part(page, 'Life area').click()
  await ready(page)
  await shoot(page, 'goal-new-open-a', { long: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await part(page, 'Why it matters').click()
  await part(page, 'Life area').click()
  await part(page, 'Dates').click()
  await sheet.getByLabel('Start').fill('2026-12-23')
  await sheet.getByLabel('Deadline').fill('2027-06-30')
  await part(page, 'How to measure it').click()
  await ready(page)
  await shoot(page, 'goal-new-open-b', { long: true })
})

test('goal-page-long', async ({ page, film }) => {
  await film({ path: run })
  await shoot(page, 'goal-page-long', { long: true })
})

test('goal-page, menu, colour, recoloured', async ({ page, film }) => {
  await film({ path: run })
  await shoot(page, 'goal-page')
  await button(page, 'Goal actions').click()
  await page.getByRole('dialog').waitFor()
  await shoot(page, 'goal-menu')
  await page.getByRole('dialog').getByRole('button', { name: 'Colour', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Colour' })
  await sheet.waitFor()
  const swatches: Record<string, any> = {}
  for (const button of await sheet.locator('button[aria-pressed]').all()) {
    swatches[`choice:${await button.getAttribute('aria-label')}`] = button
  }
  await shoot(page, 'goal-colour', { at: swatches })
  await sheet.locator('[data-area="spiritual"] button').click()
  await sheet.waitFor({ state: 'detached' }).catch(() => {})
  if (await sheet.isVisible().catch(() => false)) await page.keyboard.press('Escape')
  await page.waitForTimeout(1200)
  await ready(page)
  await shoot(page, 'goal-recoloured')
})

test('goal-number', async ({ page, film }) => {
  await film({ path: `/goals/${goals.house}` })
  await shoot(page, 'goal-number', { long: true })
})

test('goal-timeline', async ({ page, film }) => {
  await film({ path: run })
  const heading = page.getByRole('main').getByRole('heading', { name: 'Over time' })
  await heading.scrollIntoViewIfNeeded()
  await heading.evaluate((element) => {
    scrollBy(0, element.getBoundingClientRect().top - 90)
  })
  await page.waitForTimeout(1500)
  await ready(page)
  await shoot(page, 'goal-timeline', {
    at: { 'section:Over time': page.getByRole('region', { name: 'Over time' }) },
  })
})

test('goal-complete', async ({ page, film, server, me }) => {
  const id = '00000000-0000-4000-b002-000000000099'
  await film({
    path: `/goals/${id}`,
    also: () => {
      server.save(
        me,
        'goals',
        {
          title: 'Read six books this year',
          status: 'in_progress',
          progress_mode: 'manual',
          manual_progress: 100,
          target_date: '2026-12-31',
          category_id: '00000000-0000-4000-b001-000000000001',
          sort: 9,
        },
        id,
        '2026-11-23T08:00:00Z',
      )
    },
  })
  await shoot(page, 'goal-complete', {
    at: { 'button:Complete goal': button(page, 'Complete goal') },
  })
})
