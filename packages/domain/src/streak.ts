import type { Day } from './day'
import { type HabitHistory, occasionsOf, type StreakUnit, unitOf, versionOn } from './schedule'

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
 */
export function streakOf(habit: HabitHistory, today: Day): Streak {
  const version = versionOn(habit.versions, today) ?? habit.versions[0]
  const unit = version ? unitOf(version) : 'day'
  const running = { day: 0, week: 0, month: 0 }
  const bests = { day: 0, week: 0, month: 0 }

  for (const occasion of occasionsOf(habit, today)) {
    if (occasion.done >= occasion.target) {
      running[occasion.unit]++
      bests[occasion.unit] = Math.max(bests[occasion.unit], running[occasion.unit])
    } else if (occasion.whole && occasion.end < today) {
      running.day = running.week = running.month = 0
    }
  }
  return { unit, current: running[unit], best: bests[unit], bests }
}
