/** Due dates as people say them. */
import { type Day, daysBetween } from './day'
import { dayWords } from './words'

/** "12 Jan", or with its year when that isn't this one. */
export function shortDate(day: Day, today: Day, locale?: string): string {
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  return dayWords(day, { day: 'numeric', month: 'short', year }, locale)
}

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
