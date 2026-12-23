import { firstReminderLog, type ReminderFacts } from '@goalwren/domain'
import { allHabitRows } from '../history'
import type { Store } from '../store'
import { bySort, live } from '../tree'
import { timesOf } from './habits'
import { notificationSettings } from './profile'

/** What decides the reminders. It reads only the last weeks of logs, so years of them don't slow it down. */
export async function reminderFacts(store: Store): Promise<ReminderFacts> {
  const { db } = store
  const from = firstReminderLog(await store.today())
  const [habits, logs, settings, profile] = await Promise.all([
    db.habits.toArray(),
    db.habit_logs.where('day').aboveOrEqual(from).toArray(),
    notificationSettings(store).reminders(),
    db.profiles.get(store.userId),
  ])
  const active = live(habits)
    .filter((habit) => !habit.archivedAt && habit.status !== 'ended')
    .sort(bySort)
  return {
    habits: (await allHabitRows(db, active, logs)).map((rows) => ({
      id: rows.habit.id,
      name: rows.habit.name,
      history: rows.history,
      times: timesOf(rows),
    })),
    settings,
    dayEndsAt: profile?.dayEndsAt ?? 0,
  }
}
