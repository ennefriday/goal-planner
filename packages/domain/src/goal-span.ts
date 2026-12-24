/** What a goal did in a week, month or year: was it in progress, and how far did it move? */
import { addDays, type Day, type Period } from './day'

export type GoalStatus = 'not_started' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled'

/** A line of the goal's history that changes whether it is in progress. */
export interface GoalChange {
  day: Day
  to: GoalStatus | 'archived' | 'unarchived'
}

/** The words of a goal's history that `wasInProgress` looks at. */
export const GOAL_CHANGES: readonly string[] = [
  'not_started',
  'in_progress',
  'on_hold',
  'completed',
  'cancelled',
  'archived',
  'unarchived',
] satisfies GoalChange['to'][]

const isOpen = (status: GoalStatus) => status === 'not_started' || status === 'in_progress'

/**
 * Was it in progress on any day of the period? `changes` are its history, oldest first. A day on which it was
 * completed or put away still counts: it was in progress until then.
 */
export function wasInProgress(
  addedOn: Day,
  changes: readonly GoalChange[],
  { start, end }: Period,
): boolean {
  if (addedOn > end) return false
  let status: GoalStatus = 'not_started'
  let archived = false
  for (const { day, to } of changes) {
    if (day > end) break
    if (day >= start && isOpen(status) && !archived) return true
    if (to === 'archived' || to === 'unarchived') archived = to === 'archived'
    else status = to
  }
  return isOpen(status) && !archived
}

export interface ProgressDay {
  day: Day
  percent: number
}

/**
 * The line of a goal over a period, from the days on which its progress changed, oldest first. A value holds until
 * the next one. The line starts with what the goal came in with, on the evening before the period or before the
 * goal's own first day, and is drawn on to the end. `moved` is the last value less that first one. A goal without an
 * earlier value began at nothing.
 */
export function moveOver(
  days: readonly ProgressDay[],
  { start, end }: Period,
): { points: ProgressDay[]; moved: number } | null {
  const before = days.findLast(({ day }) => day < start)
  const inside = days.filter(({ day }) => day >= start && day <= end)
  const last = inside.at(-1) ?? before
  if (!last) return null
  const first = before ? start : (inside[0]?.day ?? start)
  const from = { day: addDays(first, -1), percent: before?.percent ?? 0 }
  const points = [from, ...inside]
  if (last.day !== end) points.push({ day: end, percent: last.percent })
  return { points, moved: last.percent - from.percent }
}
