import type { RoutineDetails, RoutineOnDay } from '@goalwren/data'
import { runWords, scheduleWords, timeWords, type WeekStart } from '@goalwren/domain'

export const stepsWords = (count: number) => `${count} ${count === 1 ? 'step' : 'steps'}`

/** "5 steps", or "3 of 5" once it was started. */
export const progressWords = ({ steps }: Pick<RoutineOnDay, 'steps'>) =>
  steps.some(({ state }) => state !== 'open') ? runWords(steps) : stepsWords(steps.length)

/** When it is planned. Every day is the usual, so then the time alone is enough. */
export function planWords({ routine, schedule }: RoutineDetails, weekStart: WeekStart): string {
  if (routine.time && schedule.type === 'daily') return timeWords(routine.time)
  return scheduleWords(schedule, { times: routine.time ? [routine.time] : [], weekStart })
}

/** "Read is already done." */
export function passedWords(titles: readonly string[]): string {
  if (titles.length > 2) return `${titles.length} habits are already done.`
  return `${titles.join(' and ')} ${titles.length === 1 ? 'is' : 'are'} already done.`
}
