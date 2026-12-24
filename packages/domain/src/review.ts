/** The look back at a week: when it is offered, and what it calls quiet. */
import type { PartOfDay } from './check-in'
import { type Kept, keptIn } from './consistency'
import { addDays, type Day, daysBetween, type WeekStart } from './day'
import type { HabitHistory } from './schedule'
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

/** A habit in one week: what it asked for, and the days it was done on. */
interface HabitWeek extends Kept {
  days: readonly Day[]
}

const shareOf = ({ done, asked }: Kept) => (asked === 0 ? 0 : done / asked)

/** What a habit asked for in the week so far. On its last evening, what is still open isn't held against it. */
export function keptInWeek(habit: HabitHistory, week: Span, today: Day): Kept {
  const ended = keptIn(habit, week, today)
  if (today !== week.end) return ended
  const whole = keptIn(habit, week, addDays(today, 1))
  return shareOf(whole) >= shareOf(ended) ? whole : ended
}

/**
 * The habit that went best: the largest part of its plan, then the most days. Only one that was done more than once
 * and at least half of the time is worth naming.
 */
export function bestHabit<T extends HabitWeek>(habits: readonly T[]): T | null {
  const good = habits.filter((habit) => habit.days.length > 1 && shareOf(habit) >= 0.5)
  const [best] = good.toSorted(
    (a, b) => shareOf(b) - shareOf(a) || b.days.length - a.days.length || b.done - a.done,
  )
  return best ?? null
}
