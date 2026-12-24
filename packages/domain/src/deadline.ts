/** Due dates as people say them. */
import { type Day, daysBetween } from './day'
import { dayWords } from './words'

/** A date only needs its year when it is another one, and far enough away to be mistaken. */
function yearOf(day: Day, today: Day): 'numeric' | undefined {
  const far = Math.abs(daysBetween(today, day)) > 180
  return far && day.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined
}

/** "12 Jan", or "12 Jan 2028" */
export const shortDate = (day: Day, today: Day, locale?: string): string =>
  dayWords(day, { day: 'numeric', month: 'short', year: yearOf(day, today) }, locale)

/** "Tuesday 12 January" */
export const longDate = (day: Day, today: Day, locale?: string): string =>
  dayWords(
    day,
    { weekday: 'long', day: 'numeric', month: 'long', year: yearOf(day, today) },
    locale,
  )

/** Days up to two weeks, weeks up to two months, months up to two years. So little is lost to rounding. */
const UNITS = [
  { name: 'day', days: 1, below: 15 },
  { name: 'week', days: 7, below: 60 },
  { name: 'month', days: 30.44, below: 730 },
  { name: 'year', days: 365.25, below: Number.POSITIVE_INFINITY },
]

/** "1 day", "9 days", "3 weeks", "5 months" */
export function spanWords(days: number): string {
  const unit = UNITS.find(({ below }) => days < below)
  const count = Math.round(days / (unit?.days ?? 1))
  return `${count} ${unit?.name}${count === 1 ? '' : 's'}`
}

/** "in 3 weeks", "tomorrow", "2 days ago" */
export function distanceWords(day: Day, today: Day): string {
  const days = daysBetween(today, day)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  return days > 0 ? `in ${spanWords(days)}` : `${spanWords(-days)} ago`
}

/** "In 12 days", "Tomorrow", "3 days late". For a goal, where the time left matters more than the date. */
export function countdownWords(deadline: Day, today: Day): string {
  const days = daysBetween(today, deadline)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return days < 0 ? `${spanWords(-days)} late` : `In ${spanWords(days)}`
}

/** "today", "tomorrow", then the date. For lists, where there is little room. */
export function deadlineWords(day: Day, today: Day, locale?: string): string {
  const days = daysBetween(today, day)
  return days >= 0 && days <= 1 ? distanceWords(day, today) : shortDate(day, today, locale)
}

/** "1 Jan to 12 Mar", "From 1 Jan", "Until 12 Mar", or null without dates. */
export function periodWords(
  start: Day | null,
  end: Day | null,
  today: Day,
  locale?: string,
): string | null {
  if (start && end) {
    if (start === end) return shortDate(start, today, locale)
    return `${shortDate(start, today, locale)} to ${shortDate(end, today, locale)}`
  }
  if (start) return `From ${shortDate(start, today, locale)}`
  return end && `Until ${shortDate(end, today, locale)}`
}
