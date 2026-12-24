import { addDays, type Day } from './day'
import { type HabitHistory, isPausedOn, isScheduledOn, unitOf, versionOn } from './schedule'

/**
 * What a habit's square shows for a day. `open` is today, planned and not done yet. `free` is a day that
 * asked for nothing: off the schedule, or any day of a "3 times a week" habit. `none` is outside its life.
 */
export type Mark = 'done' | 'missed' | 'open' | 'free' | 'paused' | 'none'
export interface DayMark {
  day: Day
  mark: Mark
}

/** One mark for each day from `from` to `to`, both included. */
export function marksOf(habit: HabitHistory, from: Day, to: Day, today: Day): DayMark[] {
  const done = new Set(habit.logs.filter((log) => log.done).map((log) => log.day))
  const markOn = (day: Day): Mark => {
    if (day < habit.firstDay || day > today) return 'none'
    if (habit.endedOn && day > habit.endedOn) return 'none'
    if (isPausedOn(habit.pauses, day)) return 'paused'
    if (done.has(day)) return 'done'
    const version = versionOn(habit.versions, day)
    if (!version || unitOf(version) !== 'day' || !isScheduledOn(habit, day)) return 'free'
    return day === today ? 'open' : 'missed'
  }
  const marks: DayMark[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) marks.push({ day, mark: markOn(day) })
  return marks
}

interface Planned {
  state: 'open' | 'done' | 'paused'
  period: { done: number; target: number } | null
}

/**
 * The day's "2 of 6 done", habits and tasks together. A "3 times a week" habit that has had its three asks for
 * nothing more, so it counts as done. Paused habits don't count.
 */
export function countDone(
  habits: readonly Planned[],
  tasks: readonly { state: 'open' | 'done' }[] = [],
): { done: number; total: number } {
  const counted = habits.filter((habit) => habit.state !== 'paused')
  const done = counted.filter(
    ({ state, period }) => state === 'done' || (period !== null && period.done >= period.target),
  )
  const doneTasks = tasks.filter(({ state }) => state === 'done')
  return { done: done.length + doneTasks.length, total: counted.length + tasks.length }
}
