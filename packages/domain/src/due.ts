import { type Day, daysBetween } from './day'
import { dayWords, timeWords } from './words'

/** "Today", "Tomorrow", "Friday" or "Fri 8 Jan": the shortest words that can't be misread. */
export function dateWords(day: Day, today: Day, locale?: string): string {
  const days = daysBetween(today, day)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  if (days > 1 && days < 7) return dayWords(day, { weekday: 'long' }, locale)
  const year = Math.abs(days) > 300 && ({ year: 'numeric' } as const)
  return dayWords(day, { weekday: 'short', day: 'numeric', month: 'short', ...year }, locale)
}

/** The same with the time, as in "Tomorrow, 3:00 pm". */
export const dueWords = (day: Day, time: string | null, today: Day, locale?: string): string =>
  [dateWords(day, today, locale), time && timeWords(time, locale)].filter(Boolean).join(', ')
