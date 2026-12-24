/**
 * The bell's list: what it says, when a deadline is in it and what counts as new. It keeps nothing of its own.
 *
 * What is known only by day, a deadline, becomes news at the moment that day of the user's begins, by "My day ends
 * at". So one that arrives in the night is new to someone who looked the evening before.
 */
import { addDays, type Day, momentOf } from './day'
import { countdownWords, shortDate } from './deadline'

/** How far back the list goes, today included. */
export const NEWS_DAYS = 30

export const newsSinceDay = (today: Day): Day => addDays(today, 1 - NEWS_DAYS)

export type DeadlineType = 'goal' | 'milestone'

/** Days after the date on which a deadline is news. The last is "passed", for one that is still open. */
const MOMENTS: Record<DeadlineType, readonly number[]> = {
  goal: [-7, -1, 0, 1],
  milestone: [-1, 0, 1],
}

/**
 * The day on which an open deadline last became news, or null. Only the latest of its moments counts, and none
 * before `since`: the day the item was made, or where the list begins.
 */
export function deadlineNewsDay(type: DeadlineType, due: Day, today: Day, since: Day): Day | null {
  const days = MOMENTS[type].map((offset) => addDays(due, offset))
  return days.findLast((day) => since <= day && day <= today) ?? null
}

/** The moment a day of the user's begins. With a day that ends at 3:00, that is 3:00 on its date. */
export function dayBeginsAt(day: Day, dayEndsAt: number, timeZone: string): Date {
  const two = (n: number) => String(n).padStart(2, '0')
  return momentOf(day, `${two(Math.floor(dayEndsAt / 60))}:${two(dayEndsAt % 60)}`, timeZone)
}

/** From the evening of its last day a week can be looked back on (see `weekToReview` and `partOfDay`). */
export const reviewNewsAt = (weekEnd: Day, timeZone: string): Date =>
  momentOf(weekEnd, '17:00', timeZone)

/**
 * Is it newer than the last time the list was opened? For someone who never opened it, only what is from today or
 * yesterday is, so an update of the app doesn't greet everyone with a month of old things.
 */
export function isNewNews(
  item: { at: string; day: Day },
  seenAt: string | null,
  today: Day,
): boolean {
  if (seenAt === null) return item.day >= addDays(today, -1)
  // Compared as moments: the server writes them differently from this device.
  return Date.parse(item.at) > Date.parse(seenAt)
}

/** "Goal due in 7 days", "Milestone due today", "Goal was due 22 Dec" */
export function deadlineNewsWords(
  type: DeadlineType,
  due: Day,
  today: Day,
  locale?: string,
): string {
  const name = type === 'goal' ? 'Goal' : 'Milestone'
  if (due < today) return `${name} was due ${shortDate(due, today, locale)}`
  return `${name} due ${countdownWords(due, today).toLowerCase()}`
}
