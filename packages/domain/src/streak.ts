import type { Day } from './day'
import {
  type HabitHistory,
  lastDayOf,
  occasionsOf,
  type StreakUnit,
  unitOf,
  versionOn,
} from './schedule'

export interface Streak {
  /** What the numbers count, taken from today's schedule. */
  unit: StreakUnit
  current: number
  best: number
  /** The best streak in each unit. They differ once a habit has changed between kinds of schedule. */
  bests: Record<StreakUnit, number>
}

/**
 * Days, weeks and months are counted apart, so 30 days never turn into "30 weeks". Changing the kind
 * of schedule starts the new count at zero. The old count waits, and carries on if the user switches
 * back without having missed anything in between.
 *
 * Each paused day excuses one missing time in its week or month. The streak of an ended habit stays
 * as it was on its last day.
 */
export function streakOf(habit: HabitHistory, today: Day): Streak {
  const lastDay = lastDayOf(habit, today)
  const version = versionOn(habit.versions, lastDay) ?? habit.versions[0]
  const unit = version ? unitOf(version) : 'day'
  const running = { day: 0, week: 0, month: 0 }
  const bests = { day: 0, week: 0, month: 0 }

  for (const occasion of occasionsOf(habit, lastDay)) {
    const { target, done, daysOpen, daysPaused } = occasion
    if (done >= target) {
      running[occasion.unit]++
      bests[occasion.unit] = Math.max(bests[occasion.unit], running[occasion.unit])
    } else if (
      occasion.canBreak &&
      occasion.end < lastDay &&
      done + daysPaused < Math.min(target, daysOpen + daysPaused)
    ) {
      running.day = running.week = running.month = 0
    }
  }
  return { unit, current: running[unit], best: bests[unit], bests }
}
