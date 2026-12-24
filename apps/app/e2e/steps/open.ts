import type { Locator, Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { expect, test as signedIn } from '../signed-in'

/** A Wednesday. */
export const TODAY = '2026-12-23'

/** The day this many days from today. */
export const inDays = (count: number) =>
  new Date(Date.parse(TODAY) + count * 86_400_000).toISOString().slice(0, 10)

type Fields = Record<string, unknown>
type Table = Parameters<FakeSupabase['save']>[1]

/** Saves things this user has already, and answers with their ids. */
export type Seed = {
  add: (table: Table, fields: Fields) => string
  /** Things that change together, such as a goal deleted with its plans, share one moment: `at`. */
  change: (table: Table, id: string, fields: Fields, at?: string) => void
  /** What the server has. */
  row: (id: string) => Fields | undefined
  goal: (title: string, area?: string) => string
  plan: (title: string, fields?: Fields) => string
  milestone: (title: string, fields?: Fields) => string
  /** The first `done` of these many tasks are done. */
  tasks: (names: string[], fields: Fields, done?: number) => string[]
  habit: (name: string, fields: Fields) => string
}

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

export async function visit(page: Page, path: string) {
  await page.goto(path)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.locator('main h1').first()).toBeVisible()
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
  await expect(page.getByRole('main').getByText('Loading…')).toHaveCount(0)
}

/** Signed in, at a fixed time, and fails the test if the page logs an error. */
export const test = signedIn.extend<{ watched: undefined; seed: Seed }>({
  locale: 'en-GB',
  timezoneId: 'Africa/Lagos',
  seed: async ({ server, me }, use) => {
    let sort = 0
    const add: Seed['add'] = (table, fields) => server.save(me, table, fields)
    const seed: Seed = {
      add,
      row: (id) =>
        [...server.data.account(me.id).rows.values()]
          .map(({ row }) => row)
          .find((r) => r.id === id),
      change: (table, id, fields, at) => void server.save(me, table, fields, id, at),
      goal: (title, area = 'health') => {
        const name = area.charAt(0).toUpperCase() + area.slice(1)
        const category_id = add('categories', { name, icon: 'shapes', color: area, sort: sort++ })
        return add('goals', { title, category_id, status: 'in_progress', sort: sort++ })
      },
      plan: (title, fields) => add('plans', { title, status: 'active', sort: sort++, ...fields }),
      milestone: (title, fields) =>
        add('milestones', { title, status: 'not_started', sort: sort++, ...fields }),
      tasks: (names, fields, done = 0) =>
        names.map((title, n) =>
          add('tasks', {
            title,
            sort: sort++,
            ...(n < done
              ? { status: 'done', completed_at: `${TODAY}T08:00:00Z`, completed_day: TODAY }
              : { status: 'todo' }),
            ...fields,
          }),
        ),
      habit: (name, fields) => {
        const id = add('habits', { name, kind: 'tick', status: 'active', sort: sort++, ...fields })
        const starts_on = inDays(-9)
        const schedule = { habit_id: id, starts_on, type: 'daily' }
        server.save(me, 'habit_schedules', schedule, fixedId('habit_schedules', id, starts_on))
        return id
      },
    }
    await use(seed)
  },
  watched: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      await page.clock.setFixedTime(`${TODAY}T09:00:00`)
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Chooses something from the page's menu. */
export async function choose(page: Page, action: string) {
  await page.getByRole('button', { name: /^(Plan|Milestone) actions$/ }).click()
  await page.getByRole('menuitem', { name: action }).click()
}

/** Chooses what something belongs to. */
export const pick = (sheet: Locator, name: string) => sheet.getByRole('radio', { name }).check()

/** A goal the way people really fill one in: a plan with four milestones, a loose one, and habits. */
export function marathon(seed: Seed) {
  const goal = seed.goal('Run a half marathon in under two hours')
  const plan = seed.plan('Train for 12 weeks', {
    goal_id: goal,
    start_date: inDays(-40),
    end_date: inDays(44),
    notes: 'Three runs a week: one long, one easy, one fast. Never two hard days in a row.',
  })
  const milestone = (title: string, days: number | null, fields: Fields = {}) =>
    seed.milestone(title, {
      plan_id: plan,
      due_date: days === null ? null : inDays(days),
      ...fields,
    })
  const five = milestone('Run 5 km without stopping', -20, {
    status: 'completed',
    completed_at: `${inDays(-21)}T08:00:00Z`,
  })
  const ten = milestone('Run 10 km', 9)
  const shoes = milestone('Get fitted for proper shoes', -2)
  const race = milestone('Finish a practice race', null)
  seed.tasks(['Week 1', 'Week 2'], { milestone_id: five }, 2)
  seed.tasks(
    ['Run 7 km slowly', 'Run 8 km on the coast road', 'Run 9 km', 'Rest for two days', 'Run 10 km'],
    { milestone_id: ten },
    3,
  )
  seed.tasks(['Buy a running belt', 'Ask Tunde to run along on Sundays'], { plan_id: plan }, 0)
  seed.habit('Stretch for ten minutes', { plan_id: plan })
  seed.habit('Run', { milestone_id: ten })
  return { goal, plan, five, ten, shoes, race }
}
