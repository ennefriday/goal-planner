import { tzOffset } from '@date-fns/tz'

/** A calendar date such as "2026-12-23". It has no time and no time zone. */
export type Day = string

/**
 * The user's local day at a moment.
 * `dayEndsAt` is minutes after midnight: with 180, anything before 03:00 belongs to the day before.
 */
export function dayOf(at: Date, timeZone: string, dayEndsAt = 0): Day {
  const local = shownAt(at, timeZone)
  const day = local.slice(0, 10)
  const minutes = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16))
  return minutes < dayEndsAt ? addDays(day, -1) : day
}

/** What the calendar and the clock show at a moment, such as "2026-12-23T06:00:00.000Z". Asks for the zone once. */
export const shownAt = (at: Date, timeZone: string): string =>
  new Date(at.getTime() + tzOffset(timeZone, at) * 60_000).toISOString()

// Plain dates are counted in UTC, where every day has 24 hours. A year of streaks takes thousands
// of these steps, so they stay this small.
const DAY_MS = 86_400_000
const toDay = (ms: number): Day => new Date(ms).toISOString().slice(0, 10)

export function addDays(day: Day, amount: number): Day {
  // Walking through years of days asks for the next one again and again. Mostly it is in the same month.
  const date = Number(day.slice(8))
  if (amount === 1 && date < 28) return day.slice(0, 8) + String(date + 1).padStart(2, '0')
  return toDay(Date.parse(day) + amount * DAY_MS)
}

/**
 * The moment a clock in this time zone shows "06:00" on a day. When clocks go back and show it twice, it is
 * the first one. When they go forward and skip it, it comes as much later as they skipped.
 */
export function momentOf(day: Day, time: string, timeZone: string): Date {
  const shown = Date.parse(`${day}T${time}:00Z`)
  const offset = (ms: number) => tzOffset(timeZone, new Date(ms)) * 60_000
  const before = shown - offset(shown - DAY_MS)
  const after = shown - offset(shown + DAY_MS)
  const isRight = (ms: number) => ms + offset(ms) === shown
  return new Date(!isRight(before) && isRight(after) ? after : before)
}

/** The day that a text holds, if it is one that exists. */
export function parseDay(text: unknown): Day | undefined {
  if (typeof text !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(text)) return undefined
  const at = Date.parse(text)
  return !Number.isNaN(at) && toDay(at) === text ? text : undefined
}

/** How many days after `from` is `to`? Negative when it is before. */
export function daysBetween(from: Day, to: Day): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS
}

/** Sunday is 0, Saturday is 6. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type WeekStart = 'monday' | 'sunday'

/** The first and last day of a week or month. */
export interface Period {
  start: Day
  end: Day
}

export function weekdayOf(day: Day): Weekday {
  return new Date(day).getUTCDay() as Weekday
}

export function weekOf(day: Day, weekStart: WeekStart): Period {
  const daysIn = weekStart === 'sunday' ? weekdayOf(day) : (weekdayOf(day) + 6) % 7
  const start = addDays(day, -daysIn)
  return { start, end: addDays(start, 6) }
}

export function monthOf(day: Day): Period {
  const date = new Date(day)
  const lastDay = toDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
  return { start: `${day.slice(0, 7)}-01`, end: lastDay }
}
