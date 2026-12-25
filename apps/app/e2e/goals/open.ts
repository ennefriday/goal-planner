import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, expect, test as habitTest, settled, TODAY } from '../habits/open'

export { daysAgo, expect, settled, TODAY }

/** The day this many days after today. */
export const inDays = (count: number) => daysAgo(-count)

/** An id for a seeded goal. */
export const goalId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`

type Item = { title: string; due?: string; status?: string }
export type SeedGoal = {
  id: string
  title: string
  why?: string
  notes?: string
  area?: string
  /** Its own, instead of its area's. */
  colour?: string
  status?: string
  start?: string
  deadline?: string
  archived?: boolean
  /** Set by hand. */
  percent?: number
  number?: {
    start?: number
    target: number
    unit?: string
    updates?: [daysAgo: number, value: number][]
  }
  tasks?: Item[]
  milestones?: (Item & { tasks?: Item[] })[]
  plans?: (Item & { milestones?: (Item & { tasks?: Item[] })[]; tasks?: Item[] })[]
  habits?: { name: string; done?: number[]; status?: string }[]
  /** Progress kept on earlier days. */
  line?: [daysAgo: number, percent: number][]
}

type Parent = { goal_id?: string; plan_id?: string; milestone_id?: string }

function saveGoal(
  server: FakeSupabase,
  me: { id: string },
  seed: SeedGoal,
  sort: number,
  area?: string,
) {
  const { id, number } = seed
  const at = `${TODAY}T07:00:00Z`
  server.save(
    me,
    'goals',
    {
      title: seed.title,
      why: seed.why,
      notes: seed.notes,
      category_id: area,
      color: seed.colour,
      status: seed.status ?? 'in_progress',
      completed_at: seed.status === 'completed' ? at : undefined,
      start_date: seed.start,
      target_date: seed.deadline,
      archived_at: seed.archived ? at : undefined,
      progress_mode: number ? 'number' : seed.percent === undefined ? 'steps' : 'manual',
      manual_progress: seed.percent,
      number_start: number?.start,
      number_target: number?.target,
      number_unit: number?.unit,
      sort,
    },
    id,
  )
  const save = (
    table: 'tasks' | 'milestones' | 'plans',
    items: Item[],
    due: string,
    parent: Parent,
  ) =>
    items.map((item, n) => {
      const status =
        item.status ?? { tasks: 'todo', milestones: 'not_started', plans: 'active' }[table]
      const row = { title: item.title, status, [due]: item.due, sort: n, ...parent }
      return server.save(me, table, row)
    })
  const saveMilestones = (items: SeedGoal['milestones'] = [], parent: Parent) =>
    save('milestones', items, 'due_date', parent).forEach((milestone_id, n) => {
      save('tasks', items[n]?.tasks ?? [], 'due_date', { milestone_id })
    })
  save('tasks', seed.tasks ?? [], 'due_date', { goal_id: id })
  saveMilestones(seed.milestones, { goal_id: id })
  const plans = seed.plans ?? []
  save('plans', plans, 'end_date', { goal_id: id }).forEach((plan_id, n) => {
    save('tasks', plans[n]?.tasks ?? [], 'due_date', { plan_id })
    saveMilestones(plans[n]?.milestones, { plan_id })
  })
  for (const { name, done = [], status } of seed.habits ?? []) {
    const habit = server.save(me, 'habits', {
      name,
      kind: 'tick',
      status: status ?? 'active',
      goal_id: id,
    })
    const starts_on = daysAgo(20)
    const schedule = { habit_id: habit, starts_on, type: 'daily' }
    server.save(me, 'habit_schedules', schedule, fixedId('habit_schedules', habit, starts_on))
    if (status === 'paused') {
      server.save(me, 'habit_pauses', { habit_id: habit, starts_on: daysAgo(3) })
    }
    for (const day of done.map(daysAgo)) {
      const log = { habit_id: habit, day, done: true }
      server.save(me, 'habit_logs', log, fixedId('habit_logs', habit, day))
    }
  }
  for (const [ago, value] of number?.updates ?? []) {
    server.save(me, 'goal_updates', { goal_id: id, value, day: daysAgo(ago) })
  }
  for (const [ago, percent] of seed.line ?? []) {
    const day = daysAgo(ago)
    const row = { goal_id: id, day, percent }
    server.save(me, 'goal_progress_days', row, fixedId('goal_progress_days', id, day))
  }
}

/** Opens the app with a fixed clock, with goals this user already has. */
export type OpenGoals = (page: Page, goals?: SeedGoal[], path?: string) => Promise<void>

export const test = habitTest.extend<{ openGoals: OpenGoals }>({
  openGoals: ({ server, me, openApp }, use) =>
    use(async (page, goals = [], path = '/goals') => {
      const areas = new Map<string, string>()
      for (const { area } of goals) {
        if (!area || areas.has(area)) continue
        const name = area.charAt(0).toUpperCase() + area.slice(1)
        const look = { name, icon: 'shapes', color: area, sort: areas.size }
        areas.set(area, server.save(me, 'categories', look))
      }
      goals.forEach((goal, sort) => {
        saveGoal(server, me, goal, sort, areas.get(goal.area ?? ''))
      })
      await openApp(page, [], path)
    }),
})

/** The goals on the list, in order. On a phone an open goal takes its place. */
export const listed = (page: Page) =>
  page.getByRole('list', { name: 'Your goals' }).getByRole('link')

/** A visible button, by its exact name. */
export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true })

/** Chooses from the goal's menu. */
export async function choose(page: Page, name: string) {
  await button(page, 'Goal actions').click()
  await page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
}

/** Opens "Add a goal", whichever button the screen offers. */
export async function openForm(page: Page) {
  await page
    .getByRole('button', { name: /^Add (a )?goal$/ })
    .filter({ visible: true })
    .first()
    .click()
  return page.getByRole('dialog', { name: 'Add a goal' })
}

/** The button that opens and closes a part of the form. */
export const part = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })

export const heading = (page: Page, name: string) =>
  page.getByRole('main').getByRole('heading', { name, exact: true }).filter({ visible: true })

/** The panel that says how far the open goal is. */
export const progress = (page: Page) => page.getByRole('region', { name: 'Progress', exact: true })

/** What is on the goal's page, and not in the list beside it. */
export const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
