import {
  addDays,
  compareTasks,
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
import { checklistCounts, type TaskSummary } from './tasks'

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

export interface TaskOnDay extends TaskSummary {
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
  /** The morning's choices first, then overdue ones, the day's, and others that were done on it. */
  tasks: TaskOnDay[]
  /** False when there is no running habit and no unfinished task at all, on any day. */
  anything: boolean
  routines: RoutineOnDay[]
  checkIn: Row<'check_ins'> | null
  /** What the evening before wanted to do better. */
  improve: string | null
}

/** Set times first, in order. Then the user's own order. */
const byTime = (a: { time?: string | null }, b: { time?: string | null }) =>
  (a.time ?? '99').localeCompare(b.time ?? '99')

/** Everything that is planned for a day. `keep` names tasks to show even if they no longer belong to it. */
export async function dayPlan(
  store: Store,
  day: Day,
  keep: Iterable<string> = [],
): Promise<DayPlan> {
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

  const before = addDays(day, -1)
  const checkIns = await db.check_ins.where('day').between(before, day, true, true).toArray()
  const checkIn = checkIns.find((row) => row.day === day) ?? null
  const improve = checkIns.find((row) => row.day === before)?.improve ?? null
  const dayTasks = await tasksOn(store, day, today, checkIn?.topTaskIds ?? [], [...keep])
  const counts = await checklistCounts(
    db,
    dayTasks.map(({ task }) => task.id),
  )
  const tasks = await Promise.all(
    dayTasks.map(async (item) => ({
      ...item,
      ...(await place(item.task)),
      checklist: counts.get(item.task.id) ?? { done: 0, total: 0 },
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
  const openTask = db.tasks.filter((task) => task.status === 'todo' && !task.deletedAt)
  const anything = anyHabits || tasks.length > 0 || (await openTask.first()) !== undefined
  return { day, habits, anyHabits, tasks, anything, routines, checkIn, improve }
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

/**
 * Tasks due on a day or done on it, and the morning's choices. Today also shows what is overdue. What was not
 * done on an earlier day is overdue now, so it is only shown today.
 */
async function tasksOn(
  { db }: Store,
  day: Day,
  today: Day,
  topTaskIds: string[],
  keep: string[],
): Promise<Omit<TaskOnDay, keyof Place | 'checklist'>[]> {
  const [due, done, top, kept] = await Promise.all([
    day < today
      ? []
      : db.tasks
          .where('[status+dueDate]')
          .between(['todo', day === today ? '' : day], ['todo', day], true, true)
          .toArray(),
    db.tasks.where('completedDay').equals(day).toArray(),
    day < today ? [] : db.tasks.bulkGet(topTaskIds),
    db.tasks.bulkGet(keep),
  ])
  const all = [...due, ...done, ...top, ...kept].filter((task) => task !== undefined)
  const unique = [...new Map(all.map((task) => [task.id, task])).values()]
  // By choice and due date, not by state, so that a tick moves nothing.
  const rank = ({ id, dueDate }: Row<'tasks'>) => {
    const chosen = topTaskIds.indexOf(id)
    if (chosen >= 0) return chosen - topTaskIds.length
    return dueDate === null || dueDate > day ? 2 : dueDate === day ? 1 : 0
  }
  return live(unique)
    .filter((task) => task.status !== 'cancelled')
    .sort((a, b) => rank(a) - rank(b) || compareTasks(a, b))
    .map((task) => ({
      task,
      state: task.status === 'done' ? ('done' as const) : ('open' as const),
      overdue: task.status === 'todo' && task.dueDate !== null && task.dueDate < today,
      isTop: topTaskIds.includes(task.id),
    }))
}
