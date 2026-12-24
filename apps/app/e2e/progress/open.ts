import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, expect, habitId, settled, TODAY, test } from '../habits/open'

export { daysAgo, expect, habitId, settled, TODAY, test }

type Table = Parameters<FakeSupabase['save']>[1]
type Fields = Parameters<FakeSupabase['save']>[2]

/** One part of Progress, by its heading. */
export const block = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

const AREAS = [
  ['Health and fitness', 'heart-pulse', 'health'],
  ['Education', 'graduation-cap', 'education'],
  ['Career', 'briefcase', 'career'],
  ['Business', 'store', 'business'],
  ['Financial', 'wallet', 'financial'],
  ['Relationships', 'users', 'relationships'],
  ['Spiritual', 'flame', 'spiritual'],
  ['Mental', 'brain', 'mental'],
  ['Personal', 'user', 'personal'],
  ['Others', 'shapes', 'others'],
  ['Garden and the little house by the lake', 'sprout', 'financial'],
] as const

const HABITS: [name: string, area: number, share: number, schedule?: Fields][] = [
  ['Pray', 6, 0.96],
  ['Run', 0, 0.72, { type: 'weekdays', weekdays: [1, 3, 5] }],
  ['Read ten pages', 1, 0.85],
  ['Call mum', 5, 0.3, { type: 'weekly', times_per_period: 2 }],
  ['Write down every expense, however small it was', 4, 0.6],
  ['Breathe for five minutes', 7, 0.5],
  ['Water the plants', 10, 0.9, { type: 'every_n_days', every_n_days: 3 }],
  ['Pay the rent', 4, 0.05, { type: 'monthly', times_per_period: 1 }],
]

/** Always the same numbers between 0 and 1. */
function dice(seed: number) {
  let at = seed
  return () => {
    at = (at * 1_103_515_245 + 12_345) % 2_147_483_648
    return at / 2_147_483_648
  }
}

/** A life like a real one: habits that go better and worse, and tasks in between. All of it is saved in one go. */
export function saveLife(
  server: FakeSupabase,
  me: { id: string },
  { days, habits = HABITS.length }: { days: number; habits?: number },
) {
  const changes: Parameters<FakeSupabase['data']['apply']>[1] = []
  const add = (table: Table, fields: Fields, row_id: string = crypto.randomUUID()) => {
    const edited_at = new Date().toISOString()
    changes.push({ id: crypto.randomUUID(), table, row_id, edited_at, fields })
    return row_id
  }
  const roll = dice(7)
  const areas = AREAS.map(([name, icon, color], sort) =>
    add('categories', { name, icon, color, sort, is_default: sort < 10 }),
  )
  for (let n = 0; n < habits; n++) {
    const [name = '', area = 0, share = 0, schedule = { type: 'daily' }] =
      HABITS[n % HABITS.length] ?? []
    const id = habitId(n + 1)
    const age = Math.round(days * (n % 3 === 2 ? 0.6 : 1))
    const again = n < HABITS.length ? '' : ` ${1 + Math.floor(n / HABITS.length)}`
    add('habits', { name: name + again, kind: 'tick', category_id: areas[area], sort: n }, id)
    const starts_on = daysAgo(age)
    const anchor_on = schedule.type === 'every_n_days' ? starts_on : null
    const first = { habit_id: id, starts_on, anchor_on, ...schedule }
    add('habit_schedules', first, fixedId('habit_schedules', id, starts_on))
    const weekdays = schedule.weekdays as number[] | undefined
    for (let ago = age; ago >= 0; ago--) {
      const day = daysAgo(ago)
      const season = 0.18 * Math.sin((ago + n * 40) / 25)
      if (weekdays && !weekdays.includes(new Date(day).getUTCDay())) continue
      if (schedule.type === 'every_n_days' && (age - ago) % 3 !== 0) continue
      if (roll() > share + season) continue
      const log = { habit_id: id, day, done: true }
      add('habit_logs', log, fixedId('habit_logs', id, day))
    }
  }
  for (let ago = days; ago >= 0; ago--) {
    if (roll() > 0.55) continue
    const completed_day = daysAgo(ago)
    const area = Math.floor(roll() * 12)
    const task = { title: `Task ${ago}`, status: 'done', category_id: areas[area] ?? null }
    add('tasks', { ...task, completed_day, completed_at: `${completed_day}T10:00:00Z` })
  }
  const answer = server.data.apply(me.id, changes)
  if (!answer.ok) throw new Error(JSON.stringify(answer.failed.slice(0, 3)))
  return changes.length
}

/** Waits until every block has worked out its numbers, as if someone had scrolled through all of them. */
export async function readAll(page: Page) {
  const width = page.viewportSize()?.width ?? 390
  // Taller than all of Progress, also with large text on a small phone.
  await page.setViewportSize({ width, height: 9000 })
  await expect(block(page, 'Badges')).toBeVisible()
  await expect(page.locator('main .animate-wait')).toHaveCount(0)
  await settled(page)
}
