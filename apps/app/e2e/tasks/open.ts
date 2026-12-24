import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, expect, test as habits, restart, settled, TODAY } from '../habits/open'

export { daysAgo, expect, restart, settled, TODAY }
export const TOMORROW = daysAgo(-1)

export type SeedTask = {
  title: string
  /** How many days from today it is due. Negative is overdue. */
  due?: number
  time?: string
  priority?: number
  notes?: string
  area?: string
  goal?: string
  /** Days ago on which it was done. */
  done?: number
  cancelled?: boolean
  sort?: number
  checklist?: { title: string; done?: boolean }[]
}

type OpenTasks = (page: Page, tasks?: SeedTask[], path?: string) => Promise<Record<string, string>>

/** Seeds a task and everything it needs. Returns its id. */
function plant(server: FakeSupabase, me: { id: string }) {
  const made = new Map<string, string>()
  const once = (key: string, make: () => string) => {
    const id = made.get(key) ?? make()
    made.set(key, id)
    return id
  }
  const areaId = (color: string) =>
    once(`area ${color}`, () => {
      const name = color.charAt(0).toUpperCase() + color.slice(1)
      return server.save(me, 'categories', { name, icon: 'shapes', color, sort: made.size })
    })
  return (task: SeedTask) => {
    const { title, due, area, goal, done, checklist = [] } = task
    const category_id = area && areaId(area)
    const goal_id =
      goal && once(`goal ${goal}`, () => server.save(me, 'goals', { title: goal, category_id }))
    const id = server.save(me, 'tasks', {
      title,
      goal_id,
      category_id: goal ? undefined : category_id,
      notes: task.notes,
      due_date: due === undefined ? null : daysAgo(-due),
      due_time: task.time ?? null,
      priority: task.priority ?? null,
      sort: task.sort ?? null,
      status: task.cancelled ? 'cancelled' : done === undefined ? 'todo' : 'done',
      ...(done !== undefined && {
        completed_day: daysAgo(done),
        completed_at: `${daysAgo(done)}T10:00:00Z`,
      }),
    })
    checklist.forEach((item, sort) => {
      server.save(me, 'checklist_items', { task_id: id, sort, done: false, ...item })
    })
    return id
  }
}

/** Opens the task list, or another path, with tasks this user already has. Gives their ids by name. */
export const test = habits.extend<{ openTasks: OpenTasks }>({
  openTasks: ({ server, me, openApp }, use) =>
    use(async (page, tasks = [], path = '/goals/tasks') => {
      const add = plant(server, me)
      const ids = Object.fromEntries(tasks.map((task) => [task.title, add(task)]))
      await openApp(page, [], path)
      return ids
    }),
})

export const group = (page: Page, name: string) => page.getByRole('list', { name, exact: true })
/** The names of the tasks in a group, from top to bottom. */
export const namesIn = (page: Page, name: string) =>
  group(page, name)
    .getByRole('checkbox')
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label')))
export const tick = (page: Page, title: string) =>
  page.getByRole('checkbox', { name: title, exact: true })
/** The part of a row that opens the task. */
export const row = (page: Page, title: string) =>
  page.getByRole('main').getByRole('button', { name: new RegExp(`^${title}`) })
/** The tasks as the server has them, such as "Read done". */
export const savedTasks = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()]
    .filter(({ table }) => table === 'tasks')
    .map(({ row: { title, status } }) => `${title} ${status}`)
    .sort()
/** The names in the user's own order, as the server has it. Once it is there, a restart can't lose it. */
export const savedOrder = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()]
    .filter(({ table }) => table === 'tasks')
    .sort((a, b) => Number(a.row.sort) - Number(b.row.sort))
    .map(({ row: { title } }) => title)
export const quickAdd = (page: Page) => page.getByRole('textbox', { name: 'Add a task' })

export async function openTask(page: Page, title: string) {
  await row(page, title).click()
  const sheet = page.getByRole('dialog', { name: 'Task' })
  await expect(sheet).toBeVisible()
  return sheet
}
export const part = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })
