import type { HabitSummary } from '@goalwren/data'
import {
  addDays,
  countWords,
  type Day,
  dayWords,
  numberWords,
  type Streak,
  scheduleWords,
  type WeekStart,
} from '@goalwren/domain'

const DATE = { weekday: 'short', day: 'numeric', month: 'short' } as const

/** "8 glasses · Every day at 6:00 am" */
export function planWords(
  { habit, schedule, targetAmount, times }: HabitSummary,
  weekStart: WeekStart,
): string {
  const rhythm = scheduleWords(schedule, { times: times.map(({ time }) => time), weekStart })
  if (targetAmount === null) return rhythm
  return `${numberWords(targetAmount)} ${habit.unit ?? ''}`.trim().concat(' · ', rhythm)
}

/** Why the habit isn't running, or nothing when it is. */
export function restWords({ habit, status, pause }: HabitSummary, today: Day): string | null {
  if (status === 'ended') {
    return habit.endedOn ? `Ended on ${dayWords(habit.endedOn, DATE)}` : 'Ended'
  }
  if (status !== 'paused') return null
  if (pause?.endsOn) return `Paused. Back on ${dayWords(addDays(pause.endsOn, 1), DATE)}`
  return pause && pause.startsOn > today ? 'Paused from tomorrow' : 'Paused'
}

/** "12 day streak", always on one line. */
export const streakWords = ({ current, unit }: Streak): string =>
  `${numberWords(current)}\u00a0${unit}\u00a0streak`

export const streakCount = (streak: HabitSummary['streak'], which: 'current' | 'best'): string =>
  streak ? countWords(streak[which], streak.unit) : '–'
