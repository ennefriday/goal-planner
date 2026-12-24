/** The week, month or year that Progress and the calendar look at. */
import { addDays, type Day, daysBetween, monthOf, type Period, type WeekStart, weekOf } from './day'

/** Days are text, so Math.min can't compare them. */
const earlier = (...days: Day[]): Day => days.toSorted()[0] ?? ''

export type SpanUnit = 'week' | 'month' | 'year'
export interface Span extends Period {
  unit: SpanUnit
}

/** The calendar week, month or year that a day is in. */
export function spanOf(day: Day, unit: SpanUnit, weekStart: WeekStart): Span {
  if (unit === 'week') return { unit, ...weekOf(day, weekStart) }
  if (unit === 'month') return { unit, ...monthOf(day) }
  const year = day.slice(0, 4)
  return { unit, start: `${year}-01-01`, end: `${year}-12-31` }
}

/** The one before or after. */
export const stepSpan = (span: Span, by: 1 | -1, weekStart: WeekStart): Span =>
  spanOf(addDays(by > 0 ? span.end : span.start, by), span.unit, weekStart)

/** The part that has begun, today included. Null when it all lies ahead. */
export function soFar({ start, end }: Period, today: Day): Period | null {
  if (start > today) return null
  return { start, end: earlier(end, today) }
}

/** What to compare it with: the one before, up to the same number of days while it isn't over yet. */
export function toCompareWith(span: Span, today: Day, weekStart: WeekStart): Period | null {
  const begun = soFar(span, today)
  if (!begun) return null
  const { start, end } = stepSpan(span, -1, weekStart)
  if (span.end <= today) return { start, end }
  return { start, end: earlier(end, addDays(start, daysBetween(begun.start, begun.end))) }
}

const SMALLER = { week: null, month: 'week', year: 'month' } as const

/** What it is drawn as: a week as days, a month as weeks, a year as months. Weeks end with the month. */
export function barsOf({ unit, start, end }: Span, weekStart: WeekStart): Period[] {
  const bars: Period[] = []
  const part = SMALLER[unit]
  for (let day = start; day <= end; ) {
    const last = part ? spanOf(day, part, weekStart).end : day
    bars.push({ start: day, end: earlier(last, end) })
    day = addDays(last, 1)
  }
  return bars
}
