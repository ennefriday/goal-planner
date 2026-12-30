import {
  addDays,
  consistencyOf,
  type Day,
  type DayMark,
  daysBetween,
  firstEffectiveDay,
  type HabitHistory,
  isPausedOn,
  marksOf,
  type Pause,
  type Schedule,
  type Streak,
  streakOf,
} from '@goalwren/domain'
import {
  allHabitRows,
  type Habit,
  type HabitRows,
  habitRows,
  LATE_DAYS,
  pauseNow,
  scheduleColumns,
  toSchedule,
} from '../history'
import { fixedId } from '../ids'
import {
  check,
  day as dayInput,
  habitChange,
  habitInput,
  habitOrder,
  habitTimes,
  type Input,
  InputError,
  loggedAmount,
  scheduleChange,
} from '../input'
import { parentColumns, type Store, type Writer } from '../store'
import type { Columns, Row } from '../tables'
import { bySort, live, PARENTS, type Place, placer } from '../tree'
import { awardForHabit } from './badges'
import { trashItem } from './trash'

const PARENT_COLUMNS = ['goalId', 'planId', 'milestoneId', 'taskId'] as const

export interface HabitTime {
  time: string
  /** Null means the user's usual number of follow-up reminders. */
  followUps: number | null
}

export interface HabitSummary extends Place {
  habit: Habit
  /** The schedule and target that apply today, or that will first. */
  schedule: Schedule
  targetAmount: number | null
  times: HabitTime[]
  /** Null while a new device is still downloading: a streak from half the history would be wrong. */
  streak: Streak | null
  /** Paused includes a pause that starts tomorrow, because today is already ticked. */
  status: Habit['status']
  /** The pause it is in. It ends by itself after `endsOn`, or stays until resumed. */
  pause: Pause | null
  /** Today and the six days before, oldest first. */
  week: DayMark[]
}

export interface HabitDetails extends HabitSummary {
  consistency: { 7: number | null; 30: number | null; 90: number | null }
  logs: Row<'habit_logs'>[]
  /** For `marksOf`, which draws any month. */
  history: HabitHistory
}

/** Two offline devices can both add the same time. It is still one time. */
export const timesOf = (rows: HabitRows): HabitTime[] => [
  ...new Map(rows.times.map(({ time, followUps }) => [time, { time, followUps }])).values(),
]

export const targetOn = (rows: HabitRows, day: Day): number | null =>
  (rows.schedules.findLast((row) => row.startsOn <= day) ?? rows.schedules[0])?.targetAmount ?? null

export async function hasAllHistory(store: Store): Promise<boolean> {
  return (await store.db.state.get('sync'))?.complete ?? false
}

async function saveSchedule(
  writer: Writer,
  habitId: string,
  startsOn: Day,
  schedule: Schedule,
  anchorOn: Day,
  targetAmount: number | null,
): Promise<void> {
  const profile = await writer.db.profiles.get(writer.store.userId)
  await writer.save('habit_schedules', fixedId('habit_schedules', habitId, startsOn), {
    habitId,
    startsOn,
    ...scheduleColumns(schedule, anchorOn),
    targetAmount,
    weekStart: profile?.weekStart ?? 'monday',
  })
}

async function setTimes(writer: Writer, habitId: string, times: Input<typeof habitTimes>) {
  const old = live(await writer.db.habit_times.where('habitId').equals(habitId).toArray())
  for (const row of old) {
    const isExtra = old.find(({ time }) => time === row.time) !== row
    if (isExtra || !times.some(({ time }) => time === row.time)) {
      await writer.trash('habit_times', row.id)
    }
  }
  for (const { time, followUps = null } of times) {
    const row = old.find((existing) => existing.time === time)
    if (row) await writer.save('habit_times', row.id, { followUps })
    else await writer.create('habit_times', { habitId, time, followUps })
  }
}

interface NewHabit {
  fields: Partial<Columns<'habits'>>
  schedule: Schedule
  targetAmount: number | null
  times: Input<typeof habitTimes>
}

/** Adds a habit that starts today. */
export async function addHabit(
  writer: Writer,
  { fields, schedule, targetAmount, times }: NewHabit,
): Promise<string> {
  const id = await writer.create('habits', fields)
  const target = fields.kind === 'amount' ? targetAmount : null
  await saveSchedule(writer, id, writer.today, schedule, writer.today, target)
  await setTimes(writer, id, times)
  await writer.record('habits', await writer.need('habits', id), 'created')
  return id
}

/** Only today and the two days before can be changed. */
export function needRecent({ today }: Writer, day: Day): void {
  const daysAgo = daysBetween(day, today)
  if (daysAgo < 0) throw new InputError("This day hasn't come yet")
  if (daysAgo > LATE_DAYS) throw new InputError('Only today and the two days before can be changed')
}

/** A log's day must be recent enough, and one the habit was running on. */
async function rowsForLog(writer: Writer, habitId: string, day: Day): Promise<HabitRows> {
  needRecent(writer, day)
  const rows = await habitRows(writer.db, await writer.need('habits', habitId), { logs: false })
  const { firstDay, endedOn, pauses } = rows.history
  if (day < firstDay) throw new InputError("This habit hadn't started yet")
  if (endedOn && day > endedOn) throw new InputError('This habit has ended')
  if (isPausedOn(pauses, day)) throw new InputError('This habit is paused')
  return rows
}

/** Marks a habit done, or an amount habit as having reached its target. */
export async function tickHabit(writer: Writer, habitId: string, day: Day): Promise<void> {
  const rows = await rowsForLog(writer, habitId, day)
  const log = await writer.db.habit_logs.get(fixedId('habit_logs', habitId, day))
  const target = targetOn(rows, day) ?? 0
  const amount = rows.habit.kind === 'amount' ? Math.max(target, log?.amount ?? 0) : null
  await saveLog(writer, habitId, day, amount, true)
}

/** Marks a habit not done. An amount habit goes back to nothing. */
export async function untickHabit(writer: Writer, habitId: string, day: Day): Promise<void> {
  const { habit } = await rowsForLog(writer, habitId, day)
  await saveLog(writer, habitId, day, habit.kind === 'amount' ? 0 : null, false)
}

/** Sets the day's total. The habit is done when it reaches the target. */
export async function setHabitAmount(
  writer: Writer,
  habitId: string,
  amount: number,
  day: Day,
): Promise<void> {
  const rows = await rowsForLog(writer, habitId, day)
  if (rows.habit.kind !== 'amount') throw new InputError('This habit has no amount')
  const total = check(loggedAmount, amount)
  await saveLog(writer, habitId, day, total, total >= (targetOn(rows, day) ?? 0))
}

async function saveLog(
  writer: Writer,
  habitId: string,
  day: Day,
  amount: number | null,
  done: boolean,
) {
  const id = fixedId('habit_logs', habitId, day)
  const before = await writer.db.habit_logs.get(id)
  if ((before?.done ?? false) === done && (before?.amount ?? null) === amount) return
  await writer.save('habit_logs', id, {
    habitId,
    day,
    amount,
    done,
    loggedAt: writer.at,
    timeZone: writer.store.device.timeZone(),
  })
  if (!done || before?.done) return
  await writer.startGoalOf(await writer.need('habits', habitId))
}

/** The day a pause or schedule change takes effect: tomorrow if today is already ticked. */
async function effectiveDay({ db, today }: Writer, habitId: string): Promise<Day> {
  const log = await db.habit_logs.get(fixedId('habit_logs', habitId, today))
  return firstEffectiveDay(today, log?.done ?? false)
}

async function reschedule(
  writer: Writer,
  habit: Habit,
  change: { schedule?: Schedule; targetAmount?: number },
): Promise<void> {
  const { schedules } = await habitRows(writer.db, habit)
  const from = await effectiveDay(writer, habit.id)
  const old = schedules.findLast((row) => row.startsOn <= from) ?? schedules[0]
  const next = change.schedule ?? (old ? toSchedule(old) : { type: 'daily' })
  const sameCycle = next.type === 'every_n_days' && next.everyNDays === old?.everyNDays
  const anchor = (sameCycle && old?.anchorOn) || from
  const target = habit.kind === 'amount' ? (change.targetAmount ?? old?.targetAmount ?? null) : null
  // A change made earlier today may start tomorrow. This one replaces it as well.
  const upcoming = schedules.filter((row) => row.startsOn > from).map((row) => row.startsOn)
  for (const startsOn of [from, ...upcoming]) {
    await saveSchedule(writer, habit.id, startsOn, next, anchor, target)
  }
}

/** Weeks start on another day from now on. Weeks that have passed keep the day they had. */
export async function restartWeeks(writer: Writer): Promise<void> {
  for (const habit of live(await writer.db.habits.toArray())) {
    if (habit.status !== 'ended') await reschedule(writer, habit, {})
  }
}

/**
 * Ends the pauses that go on after a day, and says if there were any. One that would end before it began never
 * happened, so it goes.
 */
async function closePauses(writer: Writer, habit: Habit, lastDay: Day): Promise<boolean> {
  const pauses = live(await writer.db.habit_pauses.where('habitId').equals(habit.id).toArray())
  const running = pauses.filter((pause) => !pause.endsOn || pause.endsOn > lastDay)
  for (const pause of running) {
    // An open pause on an active habit was never in force (see history.ts).
    if ((habit.status === 'active' && !pause.endsOn) || pause.startsOn > lastDay) {
      await writer.trash('habit_pauses', pause.id)
    } else {
      await writer.save('habit_pauses', pause.id, { endsOn: lastDay })
    }
  }
  return running.length > 0
}

/**
 * Pauses until resumed, or up to and including a day. A pause with a last day ends by itself, so the habit's
 * status stays active and the pause alone says when it rests.
 */
export async function pauseHabit(writer: Writer, id: string, until?: Day): Promise<void> {
  const habit = await writer.need('habits', id)
  if (habit.status !== 'active') return
  const startsOn = await effectiveDay(writer, id)
  if (until !== undefined && check(dayInput, until) < startsOn) {
    throw new InputError('Choose a later date', { until: 'Choose a later date' })
  }
  await closePauses(writer, habit, addDays(startsOn, -1))
  await writer.create('habit_pauses', { habitId: id, startsOn, endsOn: until ?? null })
  if (until === undefined) await writer.save('habits', id, { status: 'paused', endedOn: null })
  await writer.record('habits', habit, 'paused')
}

export async function resumeHabit(writer: Writer, id: string): Promise<void> {
  const habit = await writer.need('habits', id)
  if (habit.status === 'ended') return
  const closed = await closePauses(writer, habit, addDays(writer.today, -1))
  if (!closed && habit.status === 'active') return
  await writer.save('habits', id, { status: 'active', endedOn: null })
  await writer.record('habits', habit, 'resumed')
}

/** Call it after saving a tick, in its own write, so the tick is on the screen without waiting for this. */
export async function lookForBadges(store: Store, habitId: string, day: Day): Promise<void> {
  const log = await store.db.habit_logs.get(fixedId('habit_logs', habitId, day))
  if (log?.done) await store.write((writer) => awardForHabit(writer, habitId, day))
}

export function habits(store: Store) {
  const { db } = store

  const summarise = async (rows: HabitRows, place: Place, today: Day): Promise<HabitSummary> => {
    const row = rows.schedules.findLast((s) => s.startsOn <= today) ?? rows.schedules[0]
    const { status } = rows.habit
    const pause = status === 'ended' ? null : pauseNow(rows.history.pauses, today)
    return {
      ...place,
      habit: rows.habit,
      schedule: row ? toSchedule(row) : { type: 'daily' },
      targetAmount: targetOn(rows, today),
      times: timesOf(rows),
      streak: (await hasAllHistory(store)) ? streakOf(rows.history, today) : null,
      status: pause ? 'paused' : status,
      pause,
      week: marksOf(rows.history, addDays(today, -6), today, today),
    }
  }

  const logged = async (
    id: string,
    day: Day | undefined,
    save: (writer: Writer, on: Day) => Promise<void>,
  ) => {
    const on = await store.write(async (writer) => {
      await save(writer, day ?? writer.today)
      return day ?? writer.today
    })
    await lookForBadges(store, id, on)
  }

  return {
    create: (input: Input<typeof habitInput>): Promise<string> =>
      store.write(async (writer) => {
        const { parent = null, schedule, targetAmount, times, ...rest } = check(habitInput, input)
        if (rest.categoryId) await writer.need('categories', rest.categoryId)
        const fields = { ...rest, ...(await parentColumns(writer, PARENT_COLUMNS, parent)) }
        return addHabit(writer, {
          fields,
          schedule,
          targetAmount: targetAmount ?? null,
          times: times ?? [],
        })
      }),

    /** Saves everything given, or nothing. A new schedule or target starts as `changeSchedule` says. */
    update: (id: string, change: Input<typeof habitChange>): Promise<void> =>
      store.write(async (writer) => {
        const { parent, schedule, targetAmount, times, ...fields } = check(habitChange, change)
        const habit = await writer.need('habits', id)
        if (fields.categoryId) await writer.need('categories', fields.categoryId)
        const columns =
          parent === undefined ? {} : await parentColumns(writer, PARENT_COLUMNS, parent)
        await writer.save('habits', id, { ...fields, ...columns })
        if (times) await setTimes(writer, id, times)
        if (!schedule && targetAmount === undefined) return
        await reschedule(writer, habit, { schedule, targetAmount })
        await writer.record('habits', habit, 'schedule_changed')
      }),

    /** The user's own order, first to last. It also decides who comes first on Today at the same time. */
    setOrder: (ids: Input<typeof habitOrder>): Promise<void> =>
      store.write(async (writer) => {
        for (const [sort, id] of check(habitOrder, ids).entries()) {
          await writer.need('habits', id)
          await writer.save('habits', id, { sort })
        }
      }),

    /**
     * Changes how often, the target, or both. Days before the change keep the schedule they had.
     * Changing only the target of an "every N days" habit keeps its cycle.
     */
    changeSchedule: (id: string, change: Input<typeof scheduleChange>): Promise<void> =>
      store.write(async (writer) => {
        const habit = await writer.need('habits', id)
        await reschedule(writer, habit, check(scheduleChange, change))
        await writer.record('habits', habit, 'schedule_changed')
      }),

    /** Replaces the habit's set times. An empty list means the general reminder. */
    setTimes: (id: string, times: Input<typeof habitTimes>): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('habits', id)
        await setTimes(writer, id, check(habitTimes, times))
      }),

    pause: (id: string, until?: Day): Promise<void> =>
      store.write((writer) => pauseHabit(writer, id, until)),

    resume: (id: string): Promise<void> => store.write((writer) => resumeHabit(writer, id)),

    /** Today is the habit's last day. */
    end: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const habit = await writer.need('habits', id)
        if (habit.status === 'ended') return
        await closePauses(writer, habit, writer.today)
        await writer.save('habits', id, { status: 'ended', endedOn: writer.today })
        await writer.record('habits', habit, 'ended')
      }),

    /** Starts an ended habit again. The days in between count as paused, not as missed. */
    reopen: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const habit = await writer.need('habits', id)
        if (habit.status !== 'ended') return
        // It may have ended while paused, earlier today.
        await closePauses(writer, habit, addDays(writer.today, -1))
        const startsOn = addDays(habit.endedOn ?? writer.today, 1)
        const endsOn = addDays(writer.today, -1)
        if (startsOn <= endsOn) {
          await writer.create('habit_pauses', { habitId: id, startsOn, endsOn })
        }
        await writer.save('habits', id, { status: 'active', endedOn: null })
        await writer.record('habits', habit, 'reopened')
      }),

    archive: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const habit = await writer.need('habits', id)
        await writer.save('habits', id, { archivedAt: writer.at })
        await writer.record('habits', habit, 'archived')
      }),

    trash: (id: string): Promise<void> => store.write((writer) => trashItem(writer, 'habits', id)),

    unarchive: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const habit = await writer.need('habits', id)
        await writer.save('habits', id, { archivedAt: null })
        await writer.record('habits', habit, 'unarchived')
      }),

    tick: (id: string, day?: Day): Promise<void> =>
      logged(id, day, (writer, on) => tickHabit(writer, id, on)),

    untick: (id: string, day?: Day): Promise<void> =>
      store.write((writer) => untickHabit(writer, id, day ?? writer.today)),

    /** Sets the day's total. The habit is done when it reaches the target. */
    setAmount: (id: string, amount: number, day?: Day): Promise<void> =>
      logged(id, day, (writer, on) => setHabitAmount(writer, id, amount, on)),

    /** Without `archived`, the ones that are in use. `both` costs as much as one of the two. */
    list: async ({
      archived = false,
    }: {
      archived?: boolean | 'both'
    } = {}): Promise<HabitSummary[]> => {
      const today = await store.today()
      const rows = live(await db.habits.toArray())
        .filter((habit) => archived === 'both' || Boolean(habit.archivedAt) === archived)
        .sort(bySort)
      const place = await placer(db)
      const all = await allHabitRows(db, rows, await store.logs.all(today))
      return Promise.all(all.map(async (r) => summarise(r, await place(r.habit), today)))
    },

    /** What a habit belongs to, or would: its name, and the goal and life area it gets from there. */
    linked: async (parent: {
      type: keyof typeof PARENTS
      id: string
    }): Promise<(Place & { title: string }) | null> => {
      const row = await db.table(parent.type).get(parent.id)
      if (!row || row.deletedAt) return null
      const place = await placer(db)
      return { ...(await place({ [PARENTS[parent.type]]: parent.id })), title: row.title }
    },

    get: async (id: string): Promise<HabitDetails | null> => {
      const habit = await db.habits.get(id)
      if (!habit || habit.deletedAt) return null
      const today = await store.today()
      const rows = await habitRows(db, habit)
      const consistency = (days: 7 | 30 | 90) => consistencyOf(rows.history, days, today)
      return {
        ...(await summarise(rows, await (await placer(db))(habit), today)),
        consistency: { 7: consistency(7), 30: consistency(30), 90: consistency(90) },
        logs: rows.history.logs as Row<'habit_logs'>[],
        history: rows.history,
      }
    },
  }
}
