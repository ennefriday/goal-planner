import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import {
  daysAgo,
  expect,
  habitId,
  test as habits,
  onToday,
  restart,
  type SeedHabit,
  settled,
  TODAY,
} from '../habits/open'
import { rowsOf } from '../phone'

export { daysAgo, expect, habitId, onToday, restart, settled, TODAY }

export type SeedRoutine = {
  name: string
  /** A simple step by its words, or a habit by its number. */
  steps: (string | number)[]
  time?: string
  schedule?: { type: string; weekdays?: number[] }
  /** The name of a goal, and the colour of its life area. */
  goal?: { title: string; area: string }
  /** Today's answers, in the order of the steps. */
  answers?: ('done' | 'skipped' | 'open')[]
}

type OpenRoutines = (
  page: Page,
  routines?: SeedRoutine[],
  more?: { habits?: SeedHabit[]; path?: string },
) => Promise<Record<string, string>>

/** What one routine is on the server. Its habits have to be there already. */
function saveRoutine(server: FakeSupabase, me: { id: string }, routine: SeedRoutine, sort: number) {
  const { name, steps, time, schedule = { type: 'daily' }, goal, answers = [] } = routine
  const goal_id =
    goal &&
    server.save(me, 'goals', {
      title: goal.title,
      category_id: server.save(me, 'categories', {
        name: goal.area.charAt(0).toUpperCase() + goal.area.slice(1),
        icon: 'shapes',
        color: goal.area,
      }),
    })
  const starts_on = daysAgo(40)
  const id = server.save(me, 'routines', { name, time, sort, goal_id, starts_on, ...schedule })
  const stepIds = steps.map((step, place) =>
    server.save(me, 'routine_steps', {
      routine_id: id,
      sort: place,
      ...(typeof step === 'number' ? { habit_id: habitId(step) } : { title: step }),
    }),
  )
  if (answers.length > 0) {
    const given = answers.flatMap((answer, place) =>
      answer === 'open' ? [] : [[stepIds[place], answer]],
    )
    const run = { routine_id: id, day: TODAY, step_states: Object.fromEntries(given) }
    server.save(me, 'routine_runs', run, fixedId('routine_runs', id, TODAY))
  }
  return id
}

/** Opens the routines, or another screen, with what this user already has. Gives the routines' ids by name. */
export const test = habits.extend<{ openRoutines: OpenRoutines }>({
  openRoutines: ({ server, me, openApp }, use) =>
    use(async (page, routines = [], { habits: seeds = [], path = '/routines' } = {}) => {
      await openApp(page, seeds)
      const ids = routines.map((each, sort) => [each.name, saveRoutine(server, me, each, sort)])
      await page.goto(path)
      await expect.poll(async () => (await rowsOf(page, 'routines')).length).toBe(routines.length)
      await expect(page.locator('[data-waiting]')).toHaveCount(0)
      return Object.fromEntries(ids)
    }),
})

/** The step on the screen while a routine runs. */
export const step = (page: Page) => page.getByRole('heading', { level: 2 })
export const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).click()

/** Runs a routine from its card. */
export async function run(page: Page, name: string) {
  await page.getByRole('link', { name: new RegExp(name) }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(step(page)).toBeVisible()
}

/** The habits logged on this device, such as "2026-12-23 1 done" or "2026-12-23 2 3" for an amount. */
export const logs = async (page: Page) =>
  (await rowsOf(page, 'habit_logs'))
    .map(({ habitId: id, day, done, amount }) => {
      const what = [done && 'done', amount].filter((part) => part !== false && part !== null)
      return `${day} ${Number(String(id).slice(-12))} ${what.join(' ') || 'open'}`
    })
    .sort()
