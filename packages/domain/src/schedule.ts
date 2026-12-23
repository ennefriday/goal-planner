import {
  addDays,
  type Day,
  daysBetween,
  monthOf,
  type Period,
  type Weekday,
  type WeekStart,
  weekdayOf,
  weekOf,
} from './day'

export type Schedule =
  | { type: 'daily' }
  | { type: 'weekdays'; weekdays: readonly Weekday[] }
  | { type: 'weekly'; timesPerPeriod: number }
  | { type: 'monthly'; timesPerPeriod: number }
  | { type: 'every_n_days'; everyNDays: number }

/** A schedule from the day it starts until the next version starts. */
export type ScheduleVersion = Schedule & { startsOn: Day; weekStart: WeekStart }

/** Both days are paused too. Without `endsOn` the habit is still paused. */
export interface Pause {
  startsOn: Day
  endsOn: Day | null
}

export interface HabitPlan {
  firstDay: Day
  /** In the order they were made: when two start on one day, the last one counts. */
  versions: readonly ScheduleVersion[]
  pauses: readonly Pause[]
}

export interface HabitLog {
  day: Day
  done: boolean
}

export interface HabitHistory extends HabitPlan {
  logs: readonly HabitLog[]
}

export type StreakUnit = 'day' | 'week' | 'month'

export function versionOn(
  versions: readonly ScheduleVersion[],
  day: Day,
): ScheduleVersion | undefined {
  let found: ScheduleVersion | undefined
  for (const version of versions) {
    if (version.startsOn <= day && (!found || version.startsOn >= found.startsOn)) found = version
  }
  return found
}

export function isPausedOn(pauses: readonly Pause[], day: Day): boolean {
  return pauses.some((p) => p.startsOn <= day && (p.endsOn === null || day <= p.endsOn))
}

/** Weekly and monthly habits can be done on any day, so every day that isn't paused is scheduled. */
export function isScheduledOn(habit: HabitPlan, day: Day): boolean {
  const version = versionOn(habit.versions, day)
  if (!version || day < habit.firstDay || isPausedOn(habit.pauses, day)) return false
  return fits(version, day)
}

export function unitOf(schedule: Schedule): StreakUnit {
  if (schedule.type === 'weekly') return 'week'
  if (schedule.type === 'monthly') return 'month'
  return 'day'
}

function fits(version: ScheduleVersion, day: Day): boolean {
  if (version.type === 'weekdays') return version.weekdays.includes(weekdayOf(day))
  if (version.type === 'every_n_days') {
    return daysBetween(version.startsOn, day) % version.everyNDays === 0
  }
  return true
}

/** One chance to keep a streak: a scheduled day, or a week or month with a target. */
export interface Occasion {
  unit: StreakUnit
  /** Its last day. It is still open on that day. */
  end: Day
  target: number
  done: number
  /** Days so far on which the habit could be done. */
  daysOpen: number
  /** False for a week or month that was partly paused, cut short, or changed target part-way. */
  whole: boolean
}

/**
 * Every occasion from the habit's first day until today, oldest first.
 *
 * A week or month belongs to the schedule in use on its days. When the schedule changes part-way:
 * - to another weekly target, it stays one week. It is met if the ticks reached the target that was
 *   in use at the time, or the new one by the end. The same goes for months.
 * - to another kind, such as weekly to daily, it ends early and the new kind starts that day.
 */
export function occasionsOf(habit: HabitHistory, today: Day): Occasion[] {
  const doneDays = new Set(habit.logs.filter((log) => log.done).map((log) => log.day))
  const occasions: Occasion[] = []
  let version: ScheduleVersion | undefined
  let period: Period | undefined
  let current: Occasion | undefined

  const closeBefore = (day: Day) => {
    if (!current) return
    if (current.end >= day) {
      current.end = addDays(day, -1)
      current.whole = false
    }
    if (current.daysOpen > 0) occasions.push(current)
    current = undefined
  }

  for (let day = habit.firstDay; day <= today; day = addDays(day, 1)) {
    const next = versionOn(habit.versions, day)
    if (!next) continue
    const changed = next !== version
    version = next
    const unit = unitOf(version)
    const paused = isPausedOn(habit.pauses, day)
    const done = !paused && doneDays.has(day) ? 1 : 0

    if (version.type !== 'weekly' && version.type !== 'monthly') {
      closeBefore(day)
      if (!paused && fits(version, day)) {
        occasions.push({ unit, end: day, target: 1, done, daysOpen: 1, whole: true })
      }
      continue
    }

    if (changed || !period || day > period.end) {
      period = version.type === 'weekly' ? weekOf(day, version.weekStart) : monthOf(day)
      const target = Math.min(version.timesPerPeriod, daysBetween(period.start, period.end) + 1)
      if (current?.unit === unit && period.start < day) {
        if (current.target !== target || current.end !== period.end) current.whole = false
        if (current.done < current.target) current.target = target
        current.end = period.end
      } else {
        closeBefore(day)
        current = {
          unit,
          end: period.end,
          target,
          done: 0,
          daysOpen: 0,
          whole: period.start === day,
        }
      }
    }
    if (!current) continue
    if (paused) current.whole = false
    else current.daysOpen++
    current.done += done
  }
  if (current && current.daysOpen > 0) occasions.push(current)
  return occasions
}
