import {
  addDays,
  compareTasks,
  type Day,
  firstReminderDay,
  firstReminderLog,
  lastReminderDay,
  type ReminderFacts,
} from '@goalwren/domain'
import type { Database } from '../db'
import { allHabitRows } from '../history'
import type { Store } from '../store'
import { bySort, live } from '../tree'
import { timesOf } from './habits'
import { notificationSettings } from './profile'
import { progressWork } from './progress-work'
import { firstUse } from './review'
import { routineHistory, routineRows } from './routines'

/**
 * What decides the notifications. It reads only the last weeks of logs and the open tasks, so years of either don't slow
 * it down.
 */
export async function reminderFacts(store: Store): Promise<ReminderFacts> {
  const { db } = store
  const today = await store.today()
  const [settings, profile, habits, tasks, deadlines, checkIns, first] = await Promise.all([
    notificationSettings(store).all(),
    db.profiles.get(store.userId),
    habitFacts(db, today),
    taskFacts(db, today),
    progressWork(store).comingUp(),
    db.check_ins.where('day').aboveOrEqual(firstReminderDay(today)).toArray(),
    firstUse(store),
  ])
  // A goal is brought up a week before its date.
  const lastDay = addDays(lastReminderDay(today), 7)
  return {
    settings,
    dayEndsAt: profile?.dayEndsAt ?? 0,
    weekStart: profile?.weekStart ?? 'monday',
    ...habits,
    ...tasks,
    deadlines: deadlines
      .filter(({ day }) => today <= day && day <= lastDay)
      .map(({ type, id, title, day }) => ({ type, id, title, day })),
    checkIns: live(checkIns).flatMap(({ day, mood }) => (mood === null ? [] : [day])),
    firstUse: first,
  }
}

async function habitFacts(
  db: Database,
  today: Day,
): Promise<Pick<ReminderFacts, 'habits' | 'routines'>> {
  const from = firstReminderLog(today)
  const [habits, routines, logs] = await Promise.all([
    db.habits.toArray(),
    db.routines.toArray(),
    db.habit_logs.where('day').aboveOrEqual(from).toArray(),
  ])
  const active = live(habits)
    .filter((habit) => !habit.archivedAt && habit.status !== 'ended')
    .sort(bySort)
  const habitRows = await allHabitRows(db, active, logs)
  const timed = live(routines).filter((routine) => routine.time !== null)
  return {
    habits: habitRows.map((rows) => ({
      id: rows.habit.id,
      name: rows.habit.name,
      history: rows.history,
      times: timesOf(rows),
    })),
    routines: (await routineRows(db, timed.sort(bySort), habitRows, from))
      .filter(({ steps }) => steps.length > 0)
      .map((rows) => ({
        id: rows.routine.id,
        name: rows.routine.name,
        history: routineHistory(rows, from, today),
        time: rows.routine.time ?? '',
        habitIds: rows.steps.flatMap(({ row }) => row.habitId ?? []),
        hasSimpleSteps: rows.steps.some(({ row }) => !row.habitId),
      })),
  }
}

async function taskFacts(
  db: Database,
  today: Day,
): Promise<Pick<ReminderFacts, 'tasks' | 'lateTasks'>> {
  const [from, to] = [firstReminderDay(today), lastReminderDay(today)]
  const isInTime = (day: Day | null | undefined) => day != null && from <= day && day <= to
  const open = await openTasks(db)
  const near = open.filter(
    ({ dueDate, remind, reminderAt }) =>
      isInTime(dueDate) || (remind === 'chosen' && isInTime(reminderAt?.slice(0, 10))),
  )
  const isLate = ({ dueDate }: { dueDate: Day | null }) => dueDate !== null && dueDate < from
  return {
    tasks: near.sort(compareTasks).map(({ id, title, dueDate, dueTime, remind, reminderAt }) => ({
      id,
      title,
      dueDate,
      dueTime,
      remind,
      reminderAt,
    })),
    lateTasks: open.filter(isLate).length - near.filter(isLate).length,
  }
}

/** The indexes know the finished ones, which are thousands after a few years, so those are never read. */
async function openTasks({ tasks }: Database) {
  const [dated, all, done, trashed] = await Promise.all([
    tasks.where('[status+dueDate]').between(['todo', ''], ['todo', '\uffff']).toArray(),
    tasks.toCollection().primaryKeys(),
    tasks.where('completedDay').above('').primaryKeys(),
    tasks.where('deletedAt').above('').primaryKeys(),
  ])
  const known = new Set([...dated.map(({ id }) => id), ...done, ...trashed])
  const rest = await tasks.bulkGet(all.filter((id) => !known.has(id)))
  return live(
    [...dated, ...rest.filter((task) => task?.status === 'todo')].filter((t) => t != null),
  )
}
