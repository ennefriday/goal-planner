/** Days, times, schedules and streaks as people read them. Without a `locale`, the device's is used. */
import type { Day, Period, Weekday, WeekStart } from './day'
import type { Schedule } from './schedule'
import type { Span, SpanUnit } from './span'
import type { Streak } from './streak'

// Making a formatter is slow, and lists need the same few again and again.
const formatters = new Map<string, Intl.DateTimeFormat>()
function format(value: string, options: Intl.DateTimeFormatOptions, locale?: string): string {
  const key = `${locale} ${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    formatters.set(key, formatter)
  }
  return formatter.format(new Date(value))
}

export const dayWords = (day: Day, options: Intl.DateTimeFormatOptions, locale?: string): string =>
  format(day, options, locale)

/** "06:00" as "6:00 am", or however the device writes it. */
export const timeWords = (time: string, locale?: string): string =>
  format(`2026-01-01T${time}Z`, { hour: 'numeric', minute: '2-digit' }, locale)

const numbers = new Map<string | undefined, Intl.NumberFormat>()
export function numberWords(value: number, locale?: string): string {
  const known = numbers.get(locale) ?? new Intl.NumberFormat(locale, { maximumFractionDigits: 3 })
  numbers.set(locale, known)
  return known.format(value)
}

export function weekdayName(
  weekday: Weekday,
  length: 'long' | 'short' | 'narrow',
  locale?: string,
): string {
  // 2023-01-01 was a Sunday.
  return format(`2023-01-0${weekday + 1}`, { weekday: length }, locale)
}

/** The seven weekdays, from the day the user's week starts on. */
export function weekdaysFrom(weekStart: WeekStart): Weekday[] {
  return weekStart === 'sunday' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0]
}

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`

const timesWords = (count: number) =>
  count === 1 ? 'Once' : count === 2 ? 'Twice' : `${count} times`

interface ScheduleOptions {
  times?: readonly string[]
  weekStart?: WeekStart
  locale?: string
}

/** "Every Mon, Wed and Fri at 6:00 am" */
export function scheduleWords(
  schedule: Schedule,
  { times = [], weekStart = 'monday', locale }: ScheduleOptions = {},
): string {
  const at = times.length ? ` at ${list(times.map((time) => timeWords(time, locale)))}` : ''
  return `${rhythmWords(schedule, weekStart, locale)}${at}`
}

function rhythmWords(schedule: Schedule, weekStart: WeekStart, locale?: string): string {
  switch (schedule.type) {
    case 'daily':
      return 'Every day'
    case 'weekdays': {
      const days = weekdaysFrom(weekStart).filter((day) => schedule.weekdays.includes(day))
      if (days.length === 7) return 'Every day'
      if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Every weekday'
      const length = days.length === 1 ? 'long' : 'short'
      return `Every ${list(days.map((day) => weekdayName(day, length, locale)))}`
    }
    case 'weekly':
      return `${timesWords(schedule.timesPerPeriod)} a week`
    case 'monthly':
      return `${timesWords(schedule.timesPerPeriod)} a month`
    case 'every_n_days':
      return schedule.everyNDays === 1 ? 'Every day' : `Every ${schedule.everyNDays} days`
  }
}

/** "3 of 8 glasses" */
export function amountWords(
  amount: number,
  target: number,
  unit: string | null,
  locale?: string,
): string {
  return `${numberWords(amount, locale)} of ${numberWords(target, locale)} ${unit ?? ''}`.trim()
}

/** "12 days" */
export const countWords = (count: number, unit: Streak['unit'], locale?: string): string =>
  `${numberWords(count, locale)} ${unit}${count === 1 ? '' : 's'}`

/** What a person types into a number field: "2.5", "2,5" or "10,000". NaN when it isn't a number. */
export function parseNumber(text: string): number {
  const typed = text.trim()
  const thousands = /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(typed)
  const plain = thousands ? typed.replaceAll(',', '') : typed.replace(',', '.')
  return plain === '' ? Number.NaN : Number(plain)
}

/** "This week", "14–20 Dec", "December" or "2026". The year is only said when it isn't today's. */
export function spanName({ unit, start, end }: Span, today: Day, locale?: string): string {
  if (unit === 'year') return start.slice(0, 4)
  if (unit === 'week' && start <= today && today <= end) return 'This week'
  if (unit === 'month')
    return dayWords(start, { month: 'long', ...yearOf(start, end, today) }, locale)
  return rangeWords({ start, end }, today, locale)
}

/** The year is only said when it isn't today's. */
const yearOf = (start: Day, end: Day, today: Day) =>
  [start, end].some((day) => day.slice(0, 4) !== today.slice(0, 4))
    ? ({ year: 'numeric' } as const)
    : {}

/** "14–20 Dec" */
function rangeWords({ start, end }: Period, today: Day, locale?: string): string {
  const range = {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    ...yearOf(start, end, today),
  } as const
  return new Intl.DateTimeFormat(locale, range).formatRange(new Date(start), new Date(end))
}

/**
 * One part of a chart that shows a week as days, a month as weeks or a year as months: the short name that fits under
 * it, and the full one.
 */
export function partWords(
  part: Period,
  unit: SpanUnit,
  today: Day,
  locale?: string,
): { short: string; full: string } {
  const { start, end } = part
  const year = yearOf(start, end, today)
  if (unit === 'week') {
    const full = { weekday: 'short', day: 'numeric', month: 'short', ...year } as const
    return {
      short: dayWords(start, { weekday: 'narrow' }, locale),
      full: start === today ? 'Today' : dayWords(start, full, locale),
    }
  }
  if (unit === 'month') {
    return {
      short: dayWords(start, { day: 'numeric' }, locale),
      full: rangeWords(part, today, locale),
    }
  }
  return {
    short: dayWords(start, { month: 'narrow' }, locale),
    full: dayWords(start, { month: 'long', ...year }, locale),
  }
}
