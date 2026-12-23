import { TZDate } from '@date-fns/tz'
import { addDays as add, differenceInCalendarDays, format, parseISO } from 'date-fns'

/** A calendar date such as "2026-12-23". It has no time and no time zone. */
export type Day = string

/**
 * The user's local day at a moment.
 * `dayEndsAt` is minutes after midnight: with 180, anything before 03:00 belongs to the day before.
 */
export function dayOf(at: Date, timeZone: string, dayEndsAt = 0): Day {
  const local = new TZDate(at, timeZone)
  const day = format(local, 'yyyy-MM-dd')
  const minutes = local.getHours() * 60 + local.getMinutes()
  return minutes < dayEndsAt ? addDays(day, -1) : day
}

export function addDays(day: Day, amount: number): Day {
  return format(add(parseISO(day), amount), 'yyyy-MM-dd')
}

/** How many days after `from` is `to`? Negative when it is before. */
export function daysBetween(from: Day, to: Day): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from))
}
