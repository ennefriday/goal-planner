import {
  addDays,
  type BadgeKey,
  CHECK_INS,
  DAY_STREAKS,
  type Day,
  isBadge,
  isScheduledOn,
  streakOf,
  versionOn,
  WEEK_STREAKS,
  weekOf,
} from '@goalwren/domain'
import { allHabitRows, habitRows } from '../history'
import { fixedId } from '../ids'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import { live } from '../tree'

/** An earned badge. */
export interface Badge {
  key: BadgeKey
  earnedOn: Day
  /** The habit, goal or milestone that earned it, by its name on that day. It may be renamed or gone by now. */
  item?: string
}

const badgeId = (writer: Writer, key: BadgeKey) =>
  fixedId('badges_earned', writer.store.userId, key)

/** Gives a badge once. It is kept from then on, whatever happens to what earned it. */
export async function award(writer: Writer, key: BadgeKey, name?: string): Promise<void> {
  const state = await writer.db.state.get('sync')
  // On a new device, the badge may exist with its real date and just not be here yet.
  if (!state?.complete || (await writer.db.badges_earned.get(badgeId(writer, key)))) return
  await writer.save('badges_earned', badgeId(writer, key), {
    badgeKey: key,
    earnedOn: writer.today,
    detail: name ? { name } : null,
  })
  // Kept apart from the badge, which syncs: only this device celebrates it.
  await writer.db.state.update('sync', { unseen: [...(state.unseen ?? []), key] })
}

/** Looks for badges after a habit was done on a day. */
export async function awardForHabit(writer: Writer, habitId: string, day: Day): Promise<void> {
  const habit = await writer.db.habits.get(habitId)
  if (!habit) return
  const { name } = habit
  const { history } = await habitRows(writer.db, habit)
  await award(writer, 'first_habit', name)
  const { bests } = streakOf(history, writer.today)
  for (const n of DAY_STREAKS) if (bests.day >= n) await award(writer, `streak_days_${n}`, name)
  for (const n of WEEK_STREAKS) if (bests.week >= n) await award(writer, `streak_weeks_${n}`, name)
  if (
    !(await writer.db.badges_earned.get(badgeId(writer, 'first_full_week'))) &&
    (await isFullWeek(writer, day))
  ) {
    await award(writer, 'first_full_week')
  }
}

/** Was every habit that was scheduled in this day's week done, in a week that had habits from its start? */
async function isFullWeek(writer: Writer, day: Day): Promise<boolean> {
  const profile = await writer.db.profiles.get(writer.store.userId)
  const { start, end } = weekOf(day, profile?.weekStart ?? 'monday')
  const days = Array.from({ length: 7 }, (_, n) => addDays(start, n))
  const habits = live(await writer.db.habits.toArray()).filter((habit) => !habit.archivedAt)
  const logs = await writer.db.habit_logs.where('day').between(start, end, true, true).toArray()
  const all = (await allHabitRows(writer.db, habits, logs)).map((rows) => rows.history)
  if (!all.some((history) => history.firstDay <= start)) return false

  return all.every((history) => {
    const done = new Set(history.logs.filter((log) => log.done).map((log) => log.day))
    const scheduled = days.filter((d) => isScheduledOn(history, d))
    const version = versionOn(history.versions, end)
    if (version?.type === 'monthly') return true
    if (version?.type === 'weekly') {
      const target = Math.min(version.timesPerPeriod, scheduled.length)
      return scheduled.filter((d) => done.has(d)).length >= target
    }
    return scheduled.every((d) => done.has(d))
  })
}

export async function awardForCheckIns(writer: Writer): Promise<void> {
  const count = live(await writer.db.check_ins.toArray()).length
  for (const n of CHECK_INS) if (count >= n) await award(writer, `check_ins_${n}`)
}

export const badgeOf = ({ badgeKey, earnedOn, detail }: Row<'badges_earned'>): Badge[] => {
  if (!isBadge(badgeKey)) return []
  return [{ key: badgeKey, earnedOn, item: detail?.name ? String(detail.name) : undefined }]
}

export const badges = ({ db, userId }: Store) => ({
  /** Earned badges, oldest first. */
  list: async (): Promise<Badge[]> =>
    (await db.badges_earned.toArray())
      .sort((a, b) => a.earnedOn.localeCompare(b.earnedOn))
      .flatMap(badgeOf),

  /** Earned on this device and not celebrated yet, in the order they were earned. */
  unseen: async (): Promise<Badge[]> => {
    const keys = (await db.state.get('sync'))?.unseen ?? []
    const rows = await db.badges_earned.bulkGet(
      keys.map((key) => fixedId('badges_earned', userId, key)),
    )
    return rows.flatMap((row) => (row ? badgeOf(row) : []))
  },

  /** They have been shown, and won't be celebrated again. */
  markSeen: (keys: readonly BadgeKey[]): Promise<void> =>
    db.transaction('rw', db.state, async () => {
      const unseen = (await db.state.get('sync'))?.unseen
      if (!unseen?.some((key) => (keys as readonly string[]).includes(key))) return
      await db.state.update('sync', {
        unseen: unseen.filter((key) => !(keys as readonly string[]).includes(key)),
      })
    }),
})
