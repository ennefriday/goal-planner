import type { Page } from '@playwright/test'
import { plantCheckIn } from '../check-in/open'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, habitId, type OpenApp, type SeedHabit } from '../habits/open'
import { test as tasks } from '../tasks/open'

export { habitId, onToday, type SeedHabit } from '../habits/open'
export { daysAgo, expect, restart, type SeedTask, settled, TODAY, TOMORROW } from '../tasks/open'

type User = { id: string }

type OpenCalendar = (
  page: Page,
  seed?: { habits?: SeedHabit[]; plant?: (server: FakeSupabase, me: User) => void },
  path?: string,
) => Promise<void>

/** Opens the calendar with habits this user already has, and whatever else `plant` adds. */
export const test = tasks.extend<{ openCalendar: OpenCalendar }>({
  openCalendar: ({ server, me, openApp }, use) =>
    use(async (page, { habits = [], plant } = {}, path = '/calendar') => {
      plant?.(server, me)
      await (openApp as OpenApp)(page, habits, path)
    }),
})

/** A day in the month or the strip of a week, by the start of its name, such as "Friday 25". */
export const day = (page: Page, name: string) =>
  page.getByRole('grid').getByRole('button', { name: new RegExp(`^${name}\\b`) })
/** The names of what is on the chosen day, from top to bottom. */
export const onDay = (page: Page) =>
  page
    .getByRole('main')
    .locator('section li[data-glide]')
    .evaluateAll((lines) => lines.map((line) => line.querySelector('.break-words')?.textContent))

type Seed = { due?: number; time?: string; area?: string; title: string }
export const area = (server: FakeSupabase, me: User, color: string) =>
  server.save(me, 'categories', {
    name: color.charAt(0).toUpperCase() + color.slice(1),
    icon: 'shapes',
    color,
    sort: 1,
  })
export const task = (server: FakeSupabase, me: User, { title, due, time, area: of }: Seed) =>
  server.save(me, 'tasks', {
    title,
    due_date: due === undefined ? null : daysAgo(-due),
    due_time: time ?? null,
    category_id: of,
    status: 'todo',
  })
/** The due dates as the server has them, by name. */
export const savedDates = (server: FakeSupabase, me: User) =>
  Object.fromEntries(
    [...server.data.account(me.id).rows.values()]
      .filter(({ table }) => table === 'tasks')
      .map(({ row: { title, due_date } }) => [title, due_date]),
  )

const months = (from: number, every: (n: number) => boolean) =>
  Array.from({ length: from }, (_, n) => n).filter(every)
/** A month of real life: some of everything. */
export const FULL: SeedHabit[] = [
  {
    id: habitId(1),
    name: 'Read 20 minutes',
    area: 'mental',
    times: ['21:00'],
    age: 40,
    done: months(38, (n) => n > 0 && n % 4 !== 0),
  },
  {
    id: habitId(2),
    name: 'Drink water',
    area: 'health',
    target: 8,
    unit: 'glasses',
    age: 40,
    done: months(38, (n) => n > 0 && n % 3 !== 0),
  },
  {
    id: habitId(3),
    name: 'Run',
    area: 'health',
    times: ['06:00'],
    schedule: { type: 'weekdays', weekdays: [1, 3, 5] },
    age: 40,
    done: months(38, (n) => n % 5 !== 0),
  },
  {
    id: habitId(4),
    name: 'Pray',
    area: 'spiritual',
    times: ['05:30'],
    age: 40,
    done: months(38, (n) => n % 7 !== 1),
  },
]
export function plantFull(server: FakeSupabase, me: User) {
  const career = area(server, me, 'career')
  const business = area(server, me, 'business')
  const goal = server.save(me, 'goals', {
    title: 'Open the shop',
    category_id: business,
    target_date: daysAgo(-6),
    status: 'in_progress',
  })
  server.save(me, 'milestones', {
    title: 'Shelves are full',
    goal_id: goal,
    due_date: daysAgo(-2),
    status: 'not_started',
  })
  for (const seed of [
    { title: 'Call the bank', due: 0, time: '14:00', area: business },
    { title: 'Send the report', due: 0, area: career },
    { title: 'Buy tape', due: 1, area: business },
    { title: 'Dentist', due: 2, time: '09:30' },
    { title: 'Pay the rent', due: 5, area: career },
    { title: 'Order boxes', due: -2, area: business },
  ])
    task(server, me, seed)
  server.save(me, 'tasks', {
    title: 'Write the invitation',
    due_date: daysAgo(1),
    status: 'done',
    completed_day: daysAgo(1),
    completed_at: `${daysAgo(1)}T10:00:00Z`,
    category_id: career,
  })
  plantCheckIn({ server, me }, { day: 1, mood: 4, win: 'Slept well', improve: 'Start earlier' })
}
