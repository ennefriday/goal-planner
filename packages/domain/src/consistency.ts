import { addDays, type Day, type Period } from './day'
import { wholePercent } from './percent'
import {
  type HabitHistory,
  isScheduledOn,
  lastDayOf,
  type Occasion,
  occasionsOf,
  unitOf,
  versionOn,
} from './schedule'
import type { Span } from './span'

/**
 * The percentage of what was scheduled that got done, over the given number of days ending yesterday.
 * Weekly and monthly habits use the whole weeks or months that ended in those days. A month doesn't
 * fit in 7 days, and over 30 days the last finished month stands in when none ended.
 * Null means there is nothing to measure.
 */
export function consistencyOf(habit: HabitHistory, days: 7 | 30 | 90, today: Day): number | null {
  const version = versionOn(habit.versions, lastDayOf(habit, today))
  const monthly = version !== undefined && unitOf(version) === 'month'
  if (monthly && days === 7) return null

  const start = addDays(today, -days)
  const ended = occasionsOf(habit, today).filter((o) => o.end < today && timesAsked(o) > 0)
  let counted = ended.filter((o) => o.end >= start)
  if (monthly && days === 30 && counted.length === 0) {
    counted = ended.filter((o) => o.unit === 'month').slice(-1)
  }

  const { done, asked } = sumOf(counted)
  return asked === 0 ? null : wholePercent(done / asked)
}

/** What a habit asked for, and how much of that was done. */
export interface Kept {
  done: number
  asked: number
}

function sumOf(occasions: readonly Occasion[]): Kept {
  let done = 0
  let asked = 0
  for (const occasion of occasions) {
    done += Math.min(occasion.done, occasion.target)
    asked += timesAsked(occasion)
  }
  return { done, asked }
}

/** In days. No week or month is longer, also when the schedule changed part-way through it. */
export const LONGEST_OCCASION = 31

/**
 * The same inside a calendar week, month or year. Weekly and monthly habits use whole weeks and months, each in the
 * time it ended in, so none is counted twice or lost. A month doesn't fit in a week.
 */
export function keptIn(habit: HabitHistory, { unit, start, end }: Span, today: Day): Kept {
  // What ended before is of no use here, and a habit can be years old.
  const from = addDays(start, -LONGEST_OCCASION)
  const recent = habit.firstDay < from ? { ...habit, firstDay: from } : habit
  return sumOf(
    occasionsOf(recent, end < today ? addDays(end, 1) : today).filter((occasion) => {
      if (unit === 'week' && occasion.unit === 'month') return false
      return start <= occasion.end && occasion.end <= end && occasion.end < today
    }),
  )
}

/** With less than this, one missed day would be half of everything. */
const ENOUGH = 3

/** The percentage of all that was asked, or null while it is too little to say anything. */
export function consistencyIn(kept: readonly Kept[]): number | null {
  const done = kept.reduce((sum, each) => sum + each.done, 0)
  const asked = kept.reduce((sum, each) => sum + each.asked, 0)
  return asked < ENOUGH ? null : wholePercent(done / asked)
}

/** Was it planned or done on any day of a period? A habit is only shown in the times it was part of. */
export function isUsedIn(habit: HabitHistory, { start, end }: Period, today: Day): boolean {
  if (habit.logs.some(({ day, done }) => done && start <= day && day <= end)) return true
  const last = end < today ? end : today
  let day = habit.firstDay > start ? habit.firstDay : start
  for (; day <= last; day = addDays(day, 1)) if (isScheduledOn(habit, day)) return true
  return false
}

/**
 * The target, less one for each paused day that was missed, as in a streak. It is never more than the
 * days there were: a week that began on Saturday can't ask for three.
 */
function timesAsked({ target, done, daysOpen, daysPaused }: Occasion): number {
  return Math.min(target, daysOpen, Math.max(done, target - daysPaused))
}
