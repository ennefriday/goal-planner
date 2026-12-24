/** The calendar: which days are on it, how to move between them, and what a day says in words. */
import { addDays, type Day, daysBetween, type Period, type WeekStart, weekOf } from './day'
import type { DayShare } from './day-share'
import { longDate } from './deadline'
import { dateWords } from './due'
import type { Span } from './span'

/** The same first and last day as the date fields of a task. */
const FIRST: Day = '1900-01-01'
const LAST: Day = '2199-12-31'
export const isInCalendar = (day: Day): boolean => day >= FIRST && day <= LAST

/** Habits repeat without an end. They are only shown this far ahead. */
export const lastPlannedDay = (today: Day): Day => addDays(today, 365)

/** The weeks of a week or month as rows of seven, from the user's own first day. Null is a day outside it. */
export function weeksOf({ start, end }: Period, weekStart: WeekStart): (Day | null)[][] {
  const weeks: (Day | null)[][] = []
  for (let first = weekOf(start, weekStart).start; first <= end; first = addDays(first, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, index) => {
        const day = addDays(first, index)
        return day >= start && day <= end ? day : null
      }),
    )
  }
  return weeks
}

/** The day that is chosen when a week or month opens: today if it is in it, or else the first. */
export const dayToOpen = ({ start, end }: Span, today: Day): Day =>
  start <= today && today <= end ? today : start

/** Where a key goes from a day, as in any date grid. Undefined for keys that do something else. */
export function dayByKey(key: string, day: Day, weekStart: WeekStart): Day | undefined {
  const week = weekOf(day, weekStart)
  const days: Record<string, Day> = {
    ArrowLeft: addDays(day, -1),
    ArrowRight: addDays(day, 1),
    ArrowUp: addDays(day, -7),
    ArrowDown: addDays(day, 7),
    Home: week.start,
    End: week.end,
  }
  return Object.hasOwn(days, key) ? days[key] : undefined
}

/** What the calendar knows about a day before it is opened. */
export interface DayGlance extends DayShare {
  /** What is due on it and still open. */
  due: { tasks: number; milestones: number; goals: number }
  /** For a day ahead: the habits planned for it. */
  habitsAhead: number
}

export const countOf = (count: number, one: string): string =>
  `${count} ${one}${count === 1 ? '' : 's'}`

/** "Wednesday 23 December, 4 of 6 done, 2 tasks due". Says what the tile shows by shade and marks. */
export function glanceWords(
  { day, done, planned, due, habitsAhead }: DayGlance,
  today: Day,
  locale?: string,
): string {
  return [
    longDate(day, today, locale),
    day === today && 'today',
    planned > 0 && `${done} of ${planned} done`,
    due.tasks > 0 && `${countOf(due.tasks, 'task')} due`,
    due.milestones > 0 && `${countOf(due.milestones, 'milestone')} due`,
    due.goals > 0 && `${countOf(due.goals, 'goal')} due`,
    habitsAhead > 0 && countOf(habitsAhead, 'habit'),
  ]
    .filter(Boolean)
    .join(', ')
}

/** "Today", "Yesterday" or "Tomorrow". Any other day is named by its date alone. */
export const nearWords = (day: Day, today: Day): string | null =>
  Math.abs(daysBetween(today, day)) <= 1 ? dateWords(day, today) : null
