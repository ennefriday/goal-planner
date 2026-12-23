import { addDays, type Day } from './day'
import { wholePercent } from './percent'
import {
  type HabitHistory,
  lastDayOf,
  type Occasion,
  occasionsOf,
  unitOf,
  versionOn,
} from './schedule'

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

  let done = 0
  let asked = 0
  for (const occasion of counted) {
    done += Math.min(occasion.done, occasion.target)
    asked += timesAsked(occasion)
  }
  return asked === 0 ? null : wholePercent(done / asked)
}

/**
 * The target, less one for each paused day that was missed, as in a streak. It is never more than the
 * days there were: a week that began on Saturday can't ask for three.
 */
function timesAsked({ target, done, daysOpen, daysPaused }: Occasion): number {
  return Math.min(target, daysOpen, Math.max(done, target - daysPaused))
}
