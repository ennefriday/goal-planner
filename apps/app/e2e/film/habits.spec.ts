// biome-ignore-all lint: a tool, not a test. Habits, for the films.
import { habitId } from './life'
import { expect, onPhone, ready, shoot, test } from './shoot'

onPhone()

const button = (page: any, name: string | RegExp) =>
  page
    .getByRole('button', { name, exact: typeof name === 'string' })
    .filter({ visible: true })
    .first()
const part = (page: any, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })
const read = `/habits/${habitId(3)}`

test('habits-long', async ({ page, film }) => {
  await film({ path: '/habits', life: { done: 3 } })
  await shoot(page, 'habits-long', { long: true })
})

async function newHabit(page: any, name: string) {
  await button(page, /^Add (a )?habit$/).click()
  const sheet = page.getByRole('dialog', { name: 'Add a habit' })
  await sheet.waitFor()
  await sheet.getByLabel('Name').fill(name)
  return sheet
}

const OPEN: [string, string, ((sheet: any, page: any) => Promise<void>)?][] = [
  ['habit-new-empty', ''],
  ['habit-new-often', 'How often'],
  [
    'habit-new-time',
    'Time',
    async (sheet) => {
      await sheet.getByRole('button', { name: 'Add a time' }).click()
      await sheet.getByLabel('Time', { exact: true }).fill('07:30')
    },
  ],
  [
    'habit-new-amount',
    'Goal amount',
    async (sheet) => {
      await sheet.getByRole('textbox', { name: 'How much a day' }).fill('10')
      await sheet.getByLabel('Unit').fill('minutes')
    },
  ],
  ['habit-new-area', 'Life area'],
]
for (const [name, opened, more] of OPEN)
  test(name, async ({ page, film }) => {
    await film({ path: '/habits' })
    const sheet = await newHabit(page, 'Meditate')
    if (opened) await part(page, opened).click()
    await more?.(sheet, page)
    await ready(page)
    await shoot(page, name, {
      at: { 'field:Name': sheet.getByLabel('Name') },
      long: name === 'habit-new-area',
    })
  })

test('habit-page-long', async ({ page, film }) => {
  await film({ path: read, life: { done: 3 } })
  await shoot(page, 'habit-page-long', { long: true })
})

test('habit-menu', async ({ page, film }) => {
  await film({ path: read, life: { done: 3 } })
  const actions = page.getByRole('region', { name: 'Manage this habit' })
  await actions.scrollIntoViewIfNeeded()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await shoot(page, 'habit-menu', { at: { 'section:Manage this habit': actions } })
})

test('habit-paused', async ({ page, film }) => {
  await film({ path: read, life: { done: 2 } })
  await button(page, 'Pause').click()
  const sheet = page.getByRole('dialog', { name: 'Pause this habit' })
  await sheet.waitFor()
  await shoot(page, 'habit-pause-sheet')
  await sheet.getByRole('button', { name: 'Pause habit' }).click()
  await sheet.waitFor({ state: 'detached' })
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await ready(page)
  await shoot(page, 'habit-paused')
})

test('streak-mark', async ({ page, film }) => {
  await film({
    life: { done: 2, streaks: { 'Read 20 minutes': 29 }, unearned: ['streak_days_30'] },
  })
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Read 20 minutes/ })
    .click()
  const card = page.locator('[data-reward]')
  await card.waitFor({ timeout: 10_000 })
  await page.waitForTimeout(2000)
  await ready(page)
  await shoot(page, 'streak-mark', { at: { card } })
})
