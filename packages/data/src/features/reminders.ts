import { firstReminderLog, type ReminderFacts } from '@goalwren/domain'
import { allHabitRows } from '../history'
import type { Store } from '../store'
import { bySort, live } from '../tree'
import { timesOf } from './habits'
import { notificationSettings } from './profile'
import { routineHistory, routineRows } from './routines'

/** What decides the reminders. It reads only the last weeks of logs, so years of them don't slow it down. */
export async function reminderFacts(store: Store): Promise<ReminderFacts> {
  const { db } = store
  const today = await store.today()
  const from = firstReminderLog(today)
  const [habits, routines, logs, settings, profile] = await Promise.all([
    db.habits.toArray(),
    db.routines.toArray(),
    db.habit_logs.where('day').aboveOrEqual(from).toArray(),
    notificationSettings(store).reminders(),
    db.profiles.get(store.userId),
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
    settings,
    dayEndsAt: profile?.dayEndsAt ?? 0,
  }
}
