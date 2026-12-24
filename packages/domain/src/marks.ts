import { addDays, type Day } from './day'
import { isComplete, type StepState } from './routines'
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

interface PlannedRoutine {
  steps: readonly { habitId: string | null; state: StepState }[]
  period: Planned['period']
}

const hasEnough = (period: Planned['period']) => period !== null && period.done >= period.target

/**
 * The day's "2 of 6 done": habits, tasks and routines together. A "3 times a week" habit that has had its three
 * asks for nothing more, so it counts as done. Paused habits don't count.
 *
 * The habits in a routine are counted already. Its simple steps count together as one more thing, like the loose
 * tasks of a goal, which is done once each of them is done or skipped.
 */
export function countDone(
  habits: readonly Planned[],
  tasks: readonly { state: 'open' | 'done' }[] = [],
  routines: readonly PlannedRoutine[] = [],
): { done: number; total: number } {
  const all = [
    ...habits
      .filter(({ state }) => state !== 'paused')
      .map(({ state, period }) => state === 'done' || hasEnough(period)),
    ...tasks.map(({ state }) => state === 'done'),
    ...routines
      .map(({ steps, period }) => ({ simple: steps.filter((step) => !step.habitId), period }))
      .filter(({ simple }) => simple.length > 0)
      .map(({ simple, period }) => isComplete(simple) || hasEnough(period)),
  ]
  return { done: all.filter(Boolean).length, total: all.length }
}
