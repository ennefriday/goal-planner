import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { goalId, test as goals, type SeedGoal } from '../goals/open'
import { daysAgo, expect, settled, TODAY } from '../habits/open'

export { daysAgo, expect, goalId, settled, TODAY }

type Account = { server: FakeSupabase; me: { id: string } }
type Table = Parameters<FakeSupabase['save']>[1]
type Fields = Parameters<FakeSupabase['save']>[2]

/** Saves many rows in one go, as another device would have sent them. */
export function saveAll({ server, me }: Account, rows: [table: Table, id: string, row: Fields][]) {
  const edited_at = new Date().toISOString()
  const changes = rows.map(([table, row_id, fields]) => ({
    id: crypto.randomUUID(),
    table,
    row_id,
    edited_at,
    fields,
  }))
  const answer = server.data.apply(me.id, changes)
  if (!answer.ok) throw new Error(JSON.stringify(answer.failed.slice(0, 3)))
}

type TaskSeed = { title?: string; done?: number; due?: number; cancelled?: boolean }

/** Tasks by how many days ago they were done and were due. */
export const saveTasks = (account: Account, tasks: TaskSeed[]) =>
  saveAll(
    account,
    tasks.map(({ title = 'Task', done, due, cancelled }) => [
      'tasks',
      crypto.randomUUID(),
      {
        title,
        status: cancelled ? 'cancelled' : done === undefined ? 'todo' : 'done',
        due_date: due === undefined ? null : daysAgo(due),
        ...(done !== undefined && {
          completed_day: daysAgo(done),
          completed_at: `${daysAgo(done)}T10:00:00Z`,
        }),
      },
    ]),
  )

/** Evening check-ins, by how many days ago. */
export const saveMoods = (account: Account, moods: Record<number, number>, win?: string) =>
  saveAll(
    account,
    Object.entries(moods).map(([ago, mood]) => {
      const day = daysAgo(Number(ago))
      const row = { day, mood, win, evening_at: `${day}T19:00:00Z` }
      return ['check_ins', fixedId('check_ins', account.me.id, day), row]
    }),
  )

/** Always the same numbers between 0 and 1. */
export function dice(seed: number) {
  let at = seed
  return () => {
    at = (at * 1_103_515_245 + 12_345) % 2_147_483_648
    return at / 2_147_483_648
  }
}

export const GOALS: SeedGoal[] = [
  {
    id: goalId(1),
    title: 'Run a half marathon in under two hours, however long it takes',
    area: 'health',
    deadline: daysAgo(-40),
    percent: 48,
    line: [
      [60, 10],
      [40, 22],
      [21, 31],
      [9, 36],
      [2, 48],
    ],
    milestones: [{ title: 'First ten kilometres without a break', due: daysAgo(3) }],
  },
  {
    id: goalId(2),
    title: 'Finish the course',
    area: 'education',
    deadline: daysAgo(-9),
    percent: 71,
    line: [
      [30, 40],
      [15, 68],
      [1, 71],
    ],
    milestones: [{ title: 'Hand in the last paper', due: daysAgo(-1) }],
  },
  {
    id: goalId(3),
    title: 'Learn to sing',
    area: 'spiritual',
    percent: 20,
    line: [
      [50, 5],
      [25, 34],
      [2, 20],
    ],
  },
]

/** Opens Progress on a week, month or year. */
export async function openProgress(page: Page, unit: 'week' | 'month' | 'year' = 'week', on = '') {
  await page.goto(`/progress?unit=${unit}${on && `&on=${on}`}`)
}

/** One part of Progress, by its heading. */
export const block = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

/** Makes the screen as tall as all of Progress. A block reads its numbers only once it is near. */
export const seeAll = (page: Page) =>
  page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 9000 })

export const test = goals
