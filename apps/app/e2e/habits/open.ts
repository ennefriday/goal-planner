import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { expect, test as signedIn } from '../signed-in'

/** A Wednesday. */
export const TODAY = '2026-12-23'
const MORNING = `${TODAY}T09:00:00`

/** The day this many days before today. */
export const daysAgo = (count: number) =>
  new Date(Date.parse(TODAY) - count * 86_400_000).toISOString().slice(0, 10)

export type SeedHabit = {
  id: string
  name: string
  area?: string
  schedule?: { type: string; weekdays?: number[]; timesPerPeriod?: number; everyNDays?: number }
  times?: string[]
  target?: number
  unit?: string
  /** What one tap adds. */
  step?: number
  /** How many days ago it began. */
  age?: number
  /** Days ago on which it was done. */
  done?: number[]
}

type Account = { server: FakeSupabase; user: { id: string } }

function saveHabit({ server, user }: Account, habit: SeedHabit, sort: number, area?: string) {
  const { id, name, schedule = { type: 'daily' }, times = [], target, unit, step } = habit
  const { done = [] } = habit
  const startsOn = daysAgo(habit.age ?? Math.max(0, ...done))
  const kind = target === undefined ? 'tick' : 'amount'
  server.save(user, 'habits', { name, kind, unit, step, category_id: area, sort }, id)
  server.save(
    user,
    'habit_schedules',
    {
      habit_id: id,
      starts_on: startsOn,
      type: schedule.type,
      weekdays: schedule.weekdays,
      times_per_period: schedule.timesPerPeriod,
      every_n_days: schedule.everyNDays,
      anchor_on: schedule.everyNDays && startsOn,
      target_amount: target,
    },
    fixedId('habit_schedules', id, startsOn),
  )
  for (const time of times) server.save(user, 'habit_times', { habit_id: id, time })
  for (const day of done.map(daysAgo)) {
    const log = { habit_id: id, day, done: true, amount: target }
    server.save(user, 'habit_logs', log, fixedId('habit_logs', id, day))
  }
}

async function opened(page: Page) {
  // The tabs come once the first download is over.
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible()
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
}

/** Opens the app with a fixed clock, with habits this user already has. */
export type OpenApp = (page: Page, habits?: SeedHabit[], path?: string) => Promise<void>

/** Waits until everything that moves or fades has finished. Loading blocks never do. */
export const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => {})),
    ),
  )

/** Signed in, and fails the test if the page logs an error. */
export const test = signedIn.extend<{
  watched: undefined
  mayLog: RegExp | undefined
  openApp: OpenApp
}>({
  locale: 'en-GB',
  timezoneId: 'Africa/Lagos',
  openApp: ({ server, me }, use) =>
    use(async (page, habits = [], path = '/') => {
      const account = { server, user: me }
      const areas = new Map<string, string>()
      for (const { area } of habits) {
        if (!area || areas.has(area)) continue
        const name = area.charAt(0).toUpperCase() + area.slice(1)
        const look = { name, icon: 'shapes', color: area, sort: areas.size }
        areas.set(area, server.save(me, 'categories', look))
      }
      habits.forEach((habit, sort) => {
        saveHabit(account, habit, sort, areas.get(habit.area ?? ''))
      })
      await page.clock.setFixedTime(MORNING)
      await page.goto(path)
      await opened(page)
    }),
  /** Errors that belong to what a test does. */
  mayLog: [undefined, { option: true }],
  watched: [
    async ({ page, mayLog }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error' && !mayLog?.test(message.text()))
          problems.push(message.text())
      })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** An id for a seeded habit. */
export const habitId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** The main button of a habit on Today, by the start of its name. */
export const onToday = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name: new RegExp(`^${name}`) })

/** Opens "Add a habit", whichever button the screen offers. */
export async function openForm(page: Page) {
  const button = (name: RegExp) => page.getByRole('button', { name }).filter({ visible: true })
  // Today first asks what to add.
  await button(/^Add( (a )?habit)?$/)
    .first()
    .click()
  const kind = page.getByRole('dialog', { name: 'Add', exact: true })
  const form = page.getByRole('dialog', { name: 'Add a habit' })
  await expect(kind.or(form)).toBeVisible()
  if (await kind.isVisible()) await kind.getByRole('button', { name: /^Habit/ }).click()
  await expect(form).toBeVisible()
  return form
}

/** Opens the app again, as after closing it. */
export async function restart(page: Page) {
  // Nobody closes an app within milliseconds of a tap. A reload that fast would cut off the save itself.
  await page.waitForTimeout(300)
  await page.reload()
  await opened(page)
}
