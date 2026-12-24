import type { GoalSummary } from '@goalwren/data'
import { addDays, countdownWords, type Day, dayWords } from '@goalwren/domain'

type Goal = GoalSummary['goal']

export const STATUS: Record<Goal['status'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** Open goals are pale, a completed one is solid, and one that rests is grey. */
export type Look = 'open' | 'done' | 'resting'
export function lookOf({ status, archivedAt }: Goal): Look {
  if (status === 'completed') return 'done'
  return archivedAt || status === 'on_hold' || status === 'cancelled' ? 'resting' : 'open'
}

export const isLate = (goal: Goal, today: Day) =>
  lookOf(goal) === 'open' && goal.targetDate !== null && goal.targetDate < today

/** What a card says about time: the deadline, or why the goal isn't running. */
export function timeWords(goal: Goal, today: Day): string | null {
  if (goal.archivedAt) return 'Archived'
  if (lookOf(goal) !== 'open') return STATUS[goal.status]
  return goal.targetDate && countdownWords(goal.targetDate, today)
}

/** "Today", "Yesterday", "3 Dec", or with the year when it isn't this one. */
export function dateWords(day: Day, today: Day): string {
  if (day === today) return 'Today'
  if (day === addDays(today, -1)) return 'Yesterday'
  const sameYear = day.slice(0, 4) === today.slice(0, 4)
  return dayWords(day, { day: 'numeric', month: 'short', ...(!sameYear && { year: 'numeric' }) })
}

/** "2 milestones", or nothing for none. */
export const countOf = (count: number, name: string): string =>
  count === 0 ? '' : `${count} ${name}${count === 1 ? '' : 's'}`

/** "1 plan, 2 milestones and 3 tasks" */
export function joinWords(items: string[]): string {
  const given = items.filter(Boolean)
  return given.length < 2 ? given.join('') : `${given.slice(0, -1).join(', ')} and ${given.at(-1)}`
}
