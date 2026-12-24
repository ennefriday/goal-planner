/** Turns stored habit rows into what packages/domain calculates with. */
import {
  addDays,
  type Day,
  type HabitHistory,
  LATE_DAYS,
  occasionsOf,
  type Pause,
  type Period,
  type Schedule,
  type ScheduleVersion,
  unitOf,
} from '@goalwren/domain'
import type { Database } from './db'
import type { Store } from './store'
import type { Columns, Row } from './tables'
import { live } from './tree'

export type Habit = Row<'habits'>
type ScheduleColumns = Pick<
  Columns<'habit_schedules'>,
  'type' | 'weekdays' | 'timesPerPeriod' | 'everyNDays' | 'anchorOn' | 'weekStart'
>

export function toSchedule(row: ScheduleColumns): Schedule {
  switch (row.type) {
    case 'weekdays':
      return { type: row.type, weekdays: row.weekdays ?? [] }
    case 'weekly':
    case 'monthly':
      return { type: row.type, timesPerPeriod: row.timesPerPeriod ?? 1 }
    case 'every_n_days':
      return { type: row.type, everyNDays: row.everyNDays ?? 1 }
    default:
      return { type: 'daily' }
  }
}

/** A schedule's own columns, with those of the other types emptied. `anchorOn` is where a cycle starts. */
export function scheduleColumns(schedule: Schedule, anchorOn: Day) {
  return {
    type: schedule.type,
    weekdays: schedule.type === 'weekdays' ? [...schedule.weekdays] : null,
    timesPerPeriod: 'timesPerPeriod' in schedule ? schedule.timesPerPeriod : null,
    everyNDays: schedule.type === 'every_n_days' ? schedule.everyNDays : null,
    anchorOn: schedule.type === 'every_n_days' ? anchorOn : null,
  }
}

export const toVersion = (row: ScheduleColumns, startsOn: Day): ScheduleVersion => ({
  ...toSchedule(row),
  startsOn,
  weekStart: row.weekStart,
  anchorOn: row.anchorOn,
})

export interface HabitRows {
  habit: Habit
  /** Oldest first. */
  schedules: Row<'habit_schedules'>[]
  times: Row<'habit_times'>[]
  history: HabitHistory
}

function toHabitRows(
  habit: Habit,
  schedules: Row<'habit_schedules'>[],
  times: Row<'habit_times'>[],
  pauses: Row<'habit_pauses'>[],
  logs: Row<'habit_logs'>[],
): HabitRows {
  const versions = live(schedules).sort((a, b) => a.startsOn.localeCompare(b.startsOn))
  return {
    habit,
    schedules: versions,
    times: live(times).sort((a, b) => a.time.localeCompare(b.time)),
    history: {
      firstDay: versions[0]?.startsOn ?? '9999-12-31',
      versions: versions.map((row) => toVersion(row, row.startsOn)),
      pauses: pausesOf(habit, live(pauses)),
      endedOn: habit.endedOn,
      logs: live(logs),
    },
  }
}

/**
 * If one device paused a habit while another resumed it, the later status wins and can leave an open pause
 * behind on an active habit. Such a pause doesn't count.
 */
function pausesOf(habit: Habit, pauses: Row<'habit_pauses'>[]): Pause[] {
  return habit.status === 'active' ? pauses.filter((pause) => pause.endsOn) : pauses
}

/**
 * The history of a habit up to the day it was archived. That day only counts if it was done on it: archiving is not
 * missing. For days that have passed, where an archived habit still belongs.
 */
export async function historyInUse(store: Store, { habit, history }: HabitRows) {
  if (!habit.archivedAt) return history
  const day = await store.dayOf(habit.archivedAt)
  const isDone = history.logs.some((log) => log.done && log.day === day)
  const last = isDone ? day : addDays(day, -1)
  const endedOn = history.endedOn && history.endedOn < last ? history.endedOn : last
  return { ...history, endedOn }
}

/** Times done in the week or month a day falls in, for schedules that ask for a number of times. */
export function periodOn(history: HabitHistory, day: Day) {
  if (history.versions.every((version) => unitOf(version) === 'day')) return null
  const last = occasionsOf(history, day).at(-1)
  if (!last || last.unit === 'day' || last.end < day) return null
  return { unit: last.unit, done: last.done, target: last.target }
}

/** The pause a habit is in, or that starts tomorrow. */
export const pauseNow = (pauses: readonly Pause[], today: Day): Pause | null =>
  pauses.find((pause) => pause.endsOn === null || pause.endsOn >= today) ?? null

export async function habitRows(
  db: Database,
  habit: Habit,
  { logs: withLogs = true } = {},
): Promise<HabitRows> {
  const [schedules, times, pauses, logs] = await Promise.all([
    db.habit_schedules.where('habitId').equals(habit.id).toArray(),
    db.habit_times.where('habitId').equals(habit.id).toArray(),
    db.habit_pauses.where('habitId').equals(habit.id).toArray(),
    withLogs
      ? db.habit_logs.where('[habitId+day]').between([habit.id, ''], [habit.id, '\uffff']).toArray()
      : [],
  ])
  return toHabitRows(habit, schedules, times, pauses, logs)
}

/** The same for many habits, with the logs given. */
export async function allHabitRows(
  db: Database,
  habits: Habit[],
  logs: Row<'habit_logs'>[],
): Promise<HabitRows[]> {
  const [schedules, times, pauses] = await Promise.all([
    db.habit_schedules.toArray(),
    db.habit_times.toArray(),
    db.habit_pauses.toArray(),
  ])
  const schedulesOf = byHabit(schedules)
  const timesOf = byHabit(times)
  const pausesFor = byHabit(pauses)
  const logsOf = byHabit(logs)
  return habits.map((habit) =>
    toHabitRows(
      habit,
      schedulesOf.get(habit.id) ?? [],
      timesOf.get(habit.id) ?? [],
      pausesFor.get(habit.id) ?? [],
      logsOf.get(habit.id) ?? [],
    ),
  )
}

export { LATE_DAYS }

/**
 * Every log of the account. A year is thousands of rows, too slow to read again on every tick. Older days can
 * only change through a sync, so they are kept in memory until one brings something.
 */
export class LogBook {
  private key = ''
  private older: Promise<Row<'habit_logs'>[]> = Promise.resolve([])
  /** `older` once it is here. */
  private known: Row<'habit_logs'>[] | null = null

  constructor(private readonly db: Database) {}

  async all(today: Day): Promise<Row<'habit_logs'>[]> {
    const { habit_logs } = this.db
    const from = addDays(today, -LATE_DAYS)
    const key = await this.keyOf(from)
    const readOlder = async () => {
      const rows = await habit_logs.where('day').below(from).toArray()
      if (this.key === key) this.known = rows
      return rows
    }
    if (key !== this.key) {
      this.key = key
      this.known = null
      this.older = readOlder()
    }
    const recent = await habit_logs.where('day').aboveOrEqual(from).toArray()
    // A watched read that is no longer needed is cut off, but others may be waiting for the same rows.
    const older = await this.older.catch(() => {
      this.key = ''
      return readOlder()
    })
    return [...older, ...recent]
  }

  /** The logs of some days. They come from memory when it has them, and are else read without the rest. */
  async between(today: Day, { start, end }: Period): Promise<Row<'habit_logs'>[]> {
    const from = addDays(today, -LATE_DAYS)
    const older = (await this.keyOf(from)) === this.key ? this.known : null
    const first = older && start < from ? from : start
    const read = this.db.habit_logs.where('day').between(first, end, true, true)
    // Dexie answers a range that ends before it begins with nothing.
    const rows = await read.toArray()
    return older ? [...older.filter(({ day }) => start <= day && day <= end), ...rows] : rows
  }

  /** Changes whenever the older days may have. */
  private async keyOf(from: Day): Promise<string> {
    const sync = await this.db.state.get('sync')
    return [from, sync?.rev, sync?.settled].join()
  }
}

function byHabit<T extends { habitId: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const group = groups.get(row.habitId)
    if (group) group.push(row)
    else groups.set(row.habitId, [row])
  }
  return groups
}
