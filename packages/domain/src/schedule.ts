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
export type ScheduleVersion = Schedule & {
  startsOn: Day
  weekStart: WeekStart
  /** Where "every N days" counts from. Without it, that is `startsOn`. */
  anchorOn?: Day | null
}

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
  /** The last day of a habit that has ended. */
  endedOn?: Day | null
}

export interface HabitLog {
  day: Day
  done: boolean
}

export interface HabitHistory extends HabitPlan {
  logs: readonly HabitLog[]
}

/** Today and this many days before can still be changed. */
export const LATE_DAYS = 2

/** The day asked for if it can still be changed, or else today. */
export function recentDay(asked: Day | undefined, today: Day): Day {
  const back = asked ? daysBetween(asked, today) : 0
  return asked && back > 0 && back <= LATE_DAYS ? asked : today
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

/** Today, or the day the habit ended if that is earlier. */
export function lastDayOf(habit: HabitPlan, today: Day): Day {
  return habit.endedOn && habit.endedOn < today ? habit.endedOn : today
}

/** A pause or schedule change starts today, or tomorrow so that a tick made today still counts. */
export function firstEffectiveDay(today: Day, tickedToday: boolean): Day {
  return tickedToday ? addDays(today, 1) : today
}

/** Weekly and monthly habits can be done on any day, so every day that isn't paused is scheduled. */
export function isScheduledOn(habit: HabitPlan, day: Day): boolean {
  const version = versionOn(habit.versions, day)
  if (!version || day < habit.firstDay || day > lastDayOf(habit, day)) return false
  if (isPausedOn(habit.pauses, day)) return false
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
    return daysBetween(version.anchorOn ?? version.startsOn, day) % version.everyNDays === 0
  }
  return true
}

/** The first day a habit asks for something, when it is added on a day. */
export function firstDayOf(schedule: Schedule, addedOn: Day): Day {
  let day = addedOn
  if (schedule.type === 'weekdays' && schedule.weekdays.length > 0) {
    while (!schedule.weekdays.includes(weekdayOf(day))) day = addDays(day, 1)
  }
  return day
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
  /** Days it lost to a pause, or to a change to another kind of schedule. */
  daysPaused: number
  /** False for a week or month that began part-way, or in which the habit ended. */
  canBreak: boolean
}

/**
 * Every occasion from the habit's first day until today or the day it ended, oldest first.
 *
 * When the schedule changes part-way through a week or month:
 * - to another target or first weekday, it stays one week and has the lower of the two targets.
 * - to another kind, such as weekly to daily, it ends early and the new kind starts that day.
 */
export function occasionsOf(habit: HabitHistory, today: Day): Occasion[] {
  const doneDays = new Set(habit.logs.filter((log) => log.done).map((log) => log.day))
  const occasions: Occasion[] = []
  let version: ScheduleVersion | undefined
  let period: Period | undefined
  let current: Occasion | undefined

  const closeBefore = (day: Day, next?: StreakUnit) => {
    if (!current) return
    if (current.end >= day) {
      if (next === undefined) {
        // The habit ended.
        current.canBreak = false
      } else if (current.unit !== next) {
        // Another kind of schedule took over. Like paused days, the days lost excuse what they could
        // have held, and no more. So this can't save a week that was already lost.
        current.daysPaused += daysBetween(day, current.end) + 1
      }
      current.end = addDays(day, -1)
    }
    if (current.daysOpen > 0) occasions.push(current)
    current = undefined
  }

  const lastDay = lastDayOf(habit, today)
  for (let day = habit.firstDay; day <= lastDay; day = addDays(day, 1)) {
    const next = versionOn(habit.versions, day)
    if (!next) continue
    const changed = next !== version
    version = next
    const unit = unitOf(version)
    const paused = isPausedOn(habit.pauses, day)
    const done = !paused && doneDays.has(day) ? 1 : 0

    if (version.type !== 'weekly' && version.type !== 'monthly') {
      closeBefore(day, unit)
      if (!paused && fits(version, day)) {
        occasions.push({
          unit,
          end: day,
          target: 1,
          done,
          daysOpen: 1,
          daysPaused: 0,
          canBreak: true,
        })
      }
      continue
    }

    if (changed || !period || day > period.end) {
      period = version.type === 'weekly' ? weekOf(day, version.weekStart) : monthOf(day)
      const target = Math.min(version.timesPerPeriod, daysBetween(period.start, period.end) + 1)
      if (current?.unit === unit && period.start < day) {
        current.target = Math.min(current.target, target)
        current.end = period.end
      } else {
        closeBefore(day, unit)
        current = {
          unit,
          end: period.end,
          target,
          done: 0,
          daysOpen: 0,
          daysPaused: 0,
          canBreak: period.start === day,
        }
      }
    }
    if (!current) continue
    if (paused) current.daysPaused++
    else current.daysOpen++
    current.done += done
  }
  if (lastDay < today) closeBefore(addDays(lastDay, 1))
  else if (current && current.daysOpen > 0) occasions.push(current)
  return occasions
}
