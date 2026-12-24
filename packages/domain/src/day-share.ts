/** How much of a day's planned habits was done, and its shade on "The year" and in the calendar. */
import { addDays, type Day, type Period } from './day'
import { type HabitHistory, isScheduledOn, unitOf, versionOn } from './schedule'

/** None, up to half, more than half, all. Null is a blank day: nothing was planned, or it is still ahead. */
export type Shade = 0 | 1 | 2 | 3 | null

export interface DayShare {
  day: Day
  done: number
  planned: number
  shade: Shade
}

/** Today stays blank until something is done, because what is still open is never missing. */
function shadeOf(done: number, planned: number, isOpen: boolean): Shade {
  if (planned === 0 || (isOpen && done === 0)) return null
  if (done === 0) return 0
  if (done === planned) return 3
  return done * 2 > planned ? 2 : 1
}

/**
 * One for each day of a period, judged by the schedule that applied on it. A "3 times a week" habit asks for a
 * week and not for a day, so it only counts on the days it was done. An archived habit should come with the last
 * day it was used in `endedOn`.
 */
export function daySharesOf(
  habits: readonly HabitHistory[],
  { start, end }: Period,
  today: Day,
): DayShare[] {
  const all = habits.map((habit) => ({
    habit,
    done: new Set(
      habit.logs
        .filter((log) => log.done && log.day >= start && log.day <= end)
        .map((log) => log.day),
    ),
  }))
  const shares: DayShare[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) {
    let done = 0
    let planned = 0
    for (const { habit, done: doneDays } of day > today ? [] : all) {
      const isDone = doneDays.has(day) && isScheduledOn(habit, day)
      if (isDone) done++
      if (isDone || asksForDay(habit, day)) planned++
    }
    shares.push({ day, done, planned, shade: shadeOf(done, planned, day === today) })
  }
  return shares
}

/** Is it planned for this very day, and not just for some day of its week or month? */
export function asksForDay(habit: HabitHistory, day: Day): boolean {
  const version = versionOn(habit.versions, day)
  return version !== undefined && unitOf(version) === 'day' && isScheduledOn(habit, day)
}
