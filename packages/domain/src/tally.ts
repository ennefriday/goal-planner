/** Small counts for Progress. Each is written out in docs/ANALYTICS.md. */
import { addDays, type Day, daysBetween, type Period } from './day'

/** How many of the days fall in each bar. */
export function perBar(bars: readonly Period[], days: readonly Day[]): number[] {
  return bars.map(({ start, end }) => days.filter((day) => day >= start && day <= end).length)
}

/** Of the finished tasks that have a due date: how many were done by then? A task without one is never late. */
export function onTime(finished: readonly { completedDay: Day | null; dueDate: Day | null }[]): {
  count: number
  of: number
} {
  const dated = finished.filter(({ completedDay, dueDate }) => completedDay && dueDate)
  const early = dated.filter(({ completedDay, dueDate }) => (completedDay ?? '') <= (dueDate ?? ''))
  return { count: early.length, of: dated.length }
}

/**
 * Days with a check-in, of those that have ended. Today only counts once it has one, and nothing counts before the
 * first check-in ever.
 */
export function daysCheckedIn(
  days: readonly Day[],
  { start, end }: Period,
  first: Day,
  today: Day,
): { count: number; of: number } {
  const inside = days.filter((day) => day >= start && day <= end)
  const from = first > start ? first : start
  const to = end < today ? end : addDays(today, inside.includes(today) ? 0 : -1)
  return { count: inside.length, of: Math.max(inside.length, daysBetween(from, to) + 1) }
}
