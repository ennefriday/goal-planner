import type { Page } from '@playwright/test'
import { timeIs } from '../check-in/open'
import { habitId, type SeedHabit } from '../habits/open'
import {
  daysAgo,
  expect,
  type GOALS,
  goalId,
  saveMoods,
  saveTasks,
  settled,
  test as work,
} from '../progress-work/open'

export { daysAgo, expect, goalId, habitId, saveMoods, saveTasks, settled, timeIs }

/** Today in the other tests is Wednesday the 23rd. This is the Sunday that ends its week, and the days after it. */
export const SUNDAY = '2026-12-27'
export const MONDAY = '2026-12-28'
export const TUESDAY = '2026-12-29'
export const WEDNESDAY = '2026-12-30'

type Account = Parameters<typeof saveTasks>[0]

/** Monday is 2 days before the 23rd, Sunday 4 days after it. */
const WEEK = { mon: 2, tue: 1, wed: 0, thu: -1, fri: -2, sat: -3, sun: -4 }

/** Six habits over the week, some better than others. */
export const HABITS: SeedHabit[] = [
  { id: habitId(1), name: 'Pray', area: 'spiritual', age: 30, done: [2, 1, 0, -1, -2, -3] },
  { id: habitId(2), name: 'Read ten pages', area: 'education', age: 30, done: [2, 0, -1, -3] },
  { id: habitId(3), name: 'Run', area: 'health', age: 30, done: [1, -2] },
  { id: habitId(4), name: 'Drink water', area: 'mental', age: 30, done: [2, 1, 0, -2] },
]

/** A goal that was completed on Friday, and one with things due next week. */
const REACHED: typeof GOALS = [
  { id: goalId(1), title: 'Paint the kitchen', area: 'financial', percent: 100 },
  {
    id: goalId(2),
    title: 'Finish the course',
    area: 'education',
    percent: 60,
    milestones: [{ title: 'Hand in the last paper', due: daysAgo(-8) }],
  },
]

export function saveFullWeek(account: Account) {
  saveTasks(account, [
    { title: 'Call home', done: WEEK.mon },
    { title: 'Fix the tap', done: WEEK.thu },
    { title: 'Send the letter', done: WEEK.thu },
    { title: 'Buy new running shoes', due: -6 },
    { title: 'Late since last week', due: 5 },
  ])
  saveMoods(account, { [WEEK.tue]: 4 }, 'Called my brother after months')
  saveMoods(account, { [WEEK.fri]: 5 }, 'Ran five kilometres without a break, in the rain')
  saveMoods(account, { [WEEK.sun]: 4 })
}

/** Opens a screen at a moment. Sunday evening unless said otherwise. */
export async function at(page: Page, path = '/', time = '19:00', day = SUNDAY) {
  await timeIs(page, time, day)
  await page.goto(path)
  await expect(page.locator('main h1, h1').filter({ visible: true }).first()).toBeVisible()
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
}

export const card = (page: Page) => page.getByRole('region', { name: 'Your week' })
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const title = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 2, name })

/** `openFullWeek` opens Today on the 23rd with a whole week in it: five things to look back on. */
export const test = work.extend<{ openFullWeek: () => Promise<void> }>({
  openFullWeek: ({ page, openGoals, openApp, server, me }, use) =>
    use(async () => {
      saveFullWeek({ server, me })
      await openGoals(page, REACHED)
      const done = { status: 'completed', completed_at: '2026-12-25T10:00:00Z' }
      server.save(me, 'goals', done, REACHED[0]?.id ?? '')
      await openApp(page, HABITS)
    }),
})
