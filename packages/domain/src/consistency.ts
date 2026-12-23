import { addDays, type Day } from './day'
import { wholePercent } from './percent'
import { type HabitHistory, occasionsOf } from './schedule'

/**
 * The percentage of what was scheduled that got done, over the given number of days ending yesterday.
 * Weekly and monthly habits use the whole weeks or months that ended in those days.
 * Null means nothing scheduled has ended yet.
 */
export function consistencyOf(habit: HabitHistory, days: 7 | 30 | 90, today: Day): number | null {
  const start = addDays(today, -days)
  let done = 0
  let asked = 0
  for (const occasion of occasionsOf(habit, today)) {
    if (occasion.end < start || occasion.end >= today) continue
    // A week that began on Saturday can't ask for three days.
    const target = Math.min(occasion.target, occasion.daysOpen)
    done += Math.min(occasion.done, target)
    asked += target
  }
  return asked === 0 ? null : wholePercent(done / asked)
}
