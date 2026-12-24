import {
  type Day,
  isPausedOn,
  isScheduledOn,
  occasionsOf,
  type Streak,
  streakOf,
} from '@goalwren/domain'
import { allHabitRows, type Habit, type HabitRows, toVersion } from '../history'
import type { Store } from '../store'
import type { Row } from '../tables'
import { bySort, live, type Place, placer } from '../tree'
import { type HabitTime, hasAllHistory, targetOn, timesOf } from './habits'
import { type RoutineOnDay, routineOn } from './routines'

export interface HabitOnDay extends Place {
  habit: Habit
  state: 'open' | 'done' | 'paused'
  /** For amount habits: the day's total so far, and what it has to reach. */
  amount: number | null
  targetAmount: number | null
  /** For weekly and monthly habits: times done in this week or month, and how many it asks for. */
  period: { unit: 'week' | 'month'; done: number; target: number } | null
  times: HabitTime[]
  /** Null while a new device is still downloading. */
  streak: Streak | null
}

export interface TaskOnDay extends Place {
  task: Row<'tasks'>
  state: 'open' | 'done'
  overdue: boolean
  /** One of the tasks chosen in the morning check-in. */
  isTop: boolean
}

export interface DayPlan {
  day: Day
  habits: HabitOnDay[]
  /** False when no habit is running or paused, so there is nothing that could be planned. */
  anyHabits: boolean
  tasks: TaskOnDay[]
  routines: RoutineOnDay[]
  checkIn: Row<'check_ins'> | null
}

/** Set times first, in order. Then the user's own order. */
const byTime = (a: { time?: string | null }, b: { time?: string | null }) =>
  (a.time ?? '99').localeCompare(b.time ?? '99')

/** Everything that is planned for a day. */
export async function dayPlan(store: Store, day: Day): Promise<DayPlan> {
  const { db } = store
  const today = await store.today()
  const place = await placer(db)

  const active = live(await db.habits.toArray()).filter((habit) => !habit.archivedAt)
  const complete = await hasAllHistory(store)
  const onDay = (await allHabitRows(db, active, await store.logs.all(today)))
    .flatMap((rows) => {
      const found = habitOn(rows, day, day < today ? day : today, complete)
      return found ? [found] : []
    })
    .sort((a, b) => byTime(a.times[0] ?? {}, b.times[0] ?? {}) || bySort(a.habit, b.habit))
  const habits = await Promise.all(
    onDay.map(async (item) => ({ ...item, ...(await place(item.habit)) })),
  )

  const checkIn = (await db.check_ins.where('day').equals(day).first()) ?? null
  const tasks = await Promise.all(
    (await tasksOn(store, day, today, checkIn?.topTaskIds ?? [])).map(async (item) => ({
      ...item,
      ...(await place(item.task)),
    })),
  )

  const scheduled = live(await db.routines.toArray())
    .filter((routine) => {
      const startsOn = routine.startsOn ?? '0000-01-01'
      const versions = [toVersion(routine, startsOn)]
      return isScheduledOn({ firstDay: startsOn, versions, pauses: [] }, day)
    })
    .sort((a, b) => byTime(a, b) || bySort(a, b))
  const routines = await Promise.all(
    scheduled.map(async (routine) => ({
      ...(await place(routine)),
      ...(await routineOn(store, routine, day)),
    })),
  )
  const anyHabits = active.some((habit) => habit.status !== 'ended')
  return { day, habits, anyHabits, tasks, routines, checkIn }
}

function habitOn(
  rows: HabitRows,
  day: Day,
  asOf: Day,
  complete: boolean,
): Omit<HabitOnDay, keyof Place> | null {
  const { habit, history } = rows
  const paused = isPausedOn(history.pauses, day)
  if (!isScheduledOn(paused ? { ...history, pauses: [] } : history, day)) return null
  const log = rows.history.logs.find((entry) => entry.day === day) as Row<'habit_logs'> | undefined
  const periodic = rows.schedules.some((row) => row.timesPerPeriod)
  const occasion = periodic ? occasionsOf(history, asOf).at(-1) : undefined
  return {
    habit,
    state: paused ? 'paused' : log?.done ? 'done' : 'open',
    amount: log?.amount ?? null,
    targetAmount: targetOn(rows, day),
    period:
      occasion && occasion.unit !== 'day' && occasion.end >= asOf
        ? { unit: occasion.unit, done: occasion.done, target: occasion.target }
        : null,
    times: timesOf(rows),
    streak: complete ? streakOf(history, asOf) : null,
  }
}

/** Tasks due on a day or done on it, and the morning's choices. Today also shows what is overdue. */
async function tasksOn({ db }: Store, day: Day, today: Day, topTaskIds: string[]) {
  const [due, done, top] = await Promise.all([
    db.tasks
      .where('[status+dueDate]')
      .between(['todo', day === today ? '' : day], ['todo', day], true, true)
      .toArray(),
    db.tasks.where('completedDay').equals(day).toArray(),
    db.tasks.bulkGet(topTaskIds),
  ])
  const all = [...due, ...done, ...top].filter((task) => task !== undefined)
  const unique = [...new Map(all.map((task) => [task.id, task])).values()]
  return live(unique)
    .filter((task) => task.status !== 'cancelled')
    .map((task) => ({
      task,
      state: task.status === 'done' ? ('done' as const) : ('open' as const),
      overdue: task.status === 'todo' && task.dueDate !== null && task.dueDate < today,
      isTop: topTaskIds.includes(task.id),
    }))
    .sort(
      (a, b) =>
        byTime({ time: a.task.dueTime }, { time: b.task.dueTime }) || bySort(a.task, b.task),
    )
}
