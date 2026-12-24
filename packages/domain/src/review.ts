/** The look back at a week: when it is offered, and what it calls quiet. */
import type { PartOfDay } from './check-in'
import { addDays, type Day, daysBetween, type WeekStart } from './day'
import { type Span, spanOf } from './span'

/** The week stays open this long after its last day, as late ticks do. */
const DAYS_AFTER = 2

/** The week to look back on now: from its last evening until two days later. Null on the days between. */
export function weekToReview(today: Day, part: PartOfDay, weekStart: WeekStart): Span | null {
  const week = spanOf(today, 'week', weekStart)
  if (today === week.end) return part === 'evening' ? week : null
  if (daysBetween(week.start, today) >= DAYS_AFTER) return null
  return spanOf(addDays(week.start, -1), 'week', weekStart)
}

/** With so little done, a week is told in one line instead of counted. */
const FEW = 3
export const isQuiet = (done: number): boolean => done <= FEW

/** Someone who began in the last two days of a week has no week to look back on yet. */
export const isWorthReview = (firstUse: Day | null, week: Span): boolean =>
  firstUse !== null && daysBetween(firstUse, week.end) >= 2

/** "21 – 27 December". It names a year only where the week crosses into another. */
export function weekWords(week: Pick<Span, 'start' | 'end'>, locale?: string): string {
  const range = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
  // Thin spaces around the dash would keep a search in the journal from finding it.
  return range.formatRange(new Date(week.start), new Date(week.end)).replaceAll(/\s/g, ' ')
}
