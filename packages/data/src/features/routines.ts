import {
  addDays,
  type Day,
  firstReminderLog,
  type HabitHistory,
  isComplete,
  isScheduledOn,
  type Schedule,
  type StepState,
  stepOf,
} from '@goalwren/domain'
import type { Database } from '../db'
import {
  allHabitRows,
  type HabitRows,
  periodOn,
  scheduleColumns,
  toSchedule,
  toVersion,
} from '../history'
import { fixedId } from '../ids'
import {
  check,
  type Input,
  InputError,
  routineInput,
  routineOrder,
  routinePatch,
  routineSteps,
} from '../input'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import { bySort, live, type Place, placer } from '../tree'
import {
  lookForBadges,
  needRecent,
  setHabitAmount,
  targetOn,
  tickHabit,
  untickHabit,
} from './habits'
import { trashItem } from './trash'

type Routine = Row<'routines'>

export interface RoutineStep {
  id: string
  /** Null for a simple step. */
  habitId: string | null
  title: string
  state: StepState
  /** Done outside this routine, such as a habit ticked on Today. */
  elsewhere: boolean
  /** For a habit that counts: the day's total so far, and what it asks for. */
  amount: { now: number; target: number; unit: string | null; step: number } | null
}

export interface RoutineOnDay extends Place {
  routine: Routine
  schedule: Schedule
  /** What there is to do on the day. Habits that rest on it are left out. */
  steps: RoutineStep[]
  /** Every step is done or skipped. */
  complete: boolean
  /** For weekly and monthly routines, as for such habits. */
  period: { unit: 'week' | 'month'; done: number; target: number } | null
}

export interface RoutineDetails extends RoutineOnDay {
  /** Every step in order, whatever the day. */
  allSteps: { id: string; habitId: string | null; title: string }[]
}

/** A routine with what its days are worked out from. */
export interface RoutineRows {
  routine: Routine
  /** In order. A habit is only here with its rows, or it is resting for good or in the trash. */
  steps: { row: Row<'routine_steps'>; habit: HabitRows | undefined }[]
  runs: Map<Day, Row<'routine_runs'>>
}

/** `habits` are the ones that may show, with their logs from the first day that is asked about. */
export async function routineRows(
  db: Database,
  routines: Routine[],
  habits: HabitRows[],
  from: Day,
): Promise<RoutineRows[]> {
  if (routines.length === 0) return []
  const [steps, runs] = await Promise.all([
    db.routine_steps.toArray(),
    db.routine_runs.where('day').aboveOrEqual(from).toArray(),
  ])
  const habitById = new Map(habits.map((rows) => [rows.habit.id, rows]))
  const inOrder = live(steps).sort(bySort)
  return routines.map((routine) => ({
    routine,
    steps: inOrder
      .filter(({ routineId }) => routineId === routine.id)
      .map((row) => ({ row, habit: habitById.get(row.habitId ?? '') })),
    runs: new Map(
      runs.filter(({ routineId }) => routineId === routine.id).map((run) => [run.day, run]),
    ),
  }))
}

/** What the routine asks for on a day. A habit that is paused, archived or off that day rests here too. */
export function stepsOn({ steps, runs }: RoutineRows, day: Day): RoutineStep[] {
  const answers = runs.get(day)?.stepStates
  return steps.flatMap(({ row, habit }): RoutineStep[] => {
    const { id, habitId } = row
    if (!habitId) {
      return [
        { id, habitId, title: row.title ?? '', ...stepOf(false, answers?.[id]), amount: null },
      ]
    }
    if (!habit || habit.habit.archivedAt || !isScheduledOn(habit.history, day)) return []
    const { name, kind, unit, step } = habit.habit
    const log = habit.history.logs.find((entry) => entry.day === day) as
      | Row<'habit_logs'>
      | undefined
    const target = targetOn(habit, day)
    return [
      {
        id,
        habitId,
        title: name,
        ...stepOf(true, answers?.[id], log),
        amount:
          kind === 'amount' && target !== null
            ? { now: log?.amount ?? 0, target, unit, step: step ?? 1 }
            : null,
      },
    ]
  })
}

/** The days as a habit's, so a routine is scheduled and counted the same way. Logs start at `from`. */
export function routineHistory(rows: RoutineRows, from: Day, today: Day): HabitHistory {
  const startsOn = rows.routine.startsOn ?? '0000-01-01'
  const firstDay = startsOn < from ? from : startsOn
  const logs = []
  for (let day = firstDay; day <= today; day = addDays(day, 1)) {
    // On a day that has passed, steps changed since then don't undo it.
    const kept = day < today && Boolean(rows.runs.get(day)?.completedAt)
    logs.push({ day, done: kept || isComplete(stepsOn(rows, day)) })
  }
  return { firstDay, versions: [toVersion(rows.routine, startsOn)], pauses: [], logs }
}

function onDay(
  rows: RoutineRows,
  day: Day,
  from: Day,
  today: Day,
): Omit<RoutineOnDay, keyof Place> {
  const steps = stepsOn(rows, day)
  const schedule = toSchedule(rows.routine)
  const asOf = day < today ? day : today
  const counts = 'timesPerPeriod' in schedule
  return {
    routine: rows.routine,
    schedule,
    steps,
    complete: isComplete(steps),
    period: counts ? periodOn(routineHistory(rows, from, today), asOf) : null,
  }
}

/** The routines planned for a day that have something to do on it, in the user's order. */
export async function routinesOn(
  { db }: Store,
  habits: HabitRows[],
  day: Day,
  today: Day,
): Promise<{ any: boolean; planned: Omit<RoutineOnDay, keyof Place>[] }> {
  const routines = live(await db.routines.toArray()).sort(bySort)
  const from = firstReminderLog(today)
  const scheduled = routines.filter((routine) => {
    const startsOn = routine.startsOn ?? '0000-01-01'
    const versions = [toVersion(routine, startsOn)]
    return isScheduledOn({ firstDay: startsOn, versions, pauses: [] }, day)
  })
  const rows = await routineRows(db, scheduled, habits, from)
  return {
    any: routines.length > 0,
    planned: rows
      .map((each) => onDay(each, day, from, today))
      .filter(({ steps }) => steps.length > 0),
  }
}

async function setSteps(writer: Writer, routineId: string, steps: Input<typeof routineSteps>) {
  const old = live(await writer.db.routine_steps.where('routineId').equals(routineId).toArray())
  const kept = new Set(steps.map((step) => step.id))
  for (const step of old) {
    if (kept.has(step.id)) continue
    // A habit in the trash can come back. Its step wasn't on the form, so nobody took it out.
    const habit = step.habitId ? await writer.db.habits.get(step.habitId) : null
    if (habit?.deletedAt) continue
    await writer.trash('routine_steps', step.id)
  }
  for (const [sort, step] of steps.entries()) {
    const habitId = 'habitId' in step ? step.habitId : null
    if (habitId) await writer.need('habits', habitId)
    const columns = { habitId, title: 'title' in step ? step.title : null, sort }
    const existing = old.find((row) => row.id === step.id)
    if (existing) await writer.save('routine_steps', existing.id, columns)
    else await writer.create('routine_steps', { routineId, ...columns })
  }
}

interface Answer {
  /** The day the routine was started on. Today, or one of the two days before. */
  day?: Day
  /** For a habit that counts: the day's new total. Without it, "done" means the whole target. */
  amount?: number
}

export function routines(store: Store) {
  const { db } = store

  const details = async (routines: Routine[], day?: Day): Promise<RoutineDetails[]> => {
    if (routines.length === 0) return []
    const today = await store.today()
    const from = firstReminderLog(today)
    const habits = live(await db.habits.toArray())
    const logs = await db.habit_logs.where('day').aboveOrEqual(from).toArray()
    const all = await routineRows(db, routines, await allHabitRows(db, habits, logs), from)
    const place = await placer(db)
    return Promise.all(
      all.map(async (rows) => ({
        ...(await place(rows.routine)),
        ...onDay(rows, day ?? today, from, today),
        allSteps: rows.steps.flatMap(({ row: { id, habitId, title }, habit }) =>
          habitId && !habit ? [] : [{ id, habitId, title: habit?.habit.name ?? title ?? '' }],
        ),
      })),
    )
  }

  return {
    create: (
      input: Input<typeof routineInput>,
      steps?: Input<typeof routineSteps>,
    ): Promise<string> =>
      store.write(async (writer) => {
        const { schedule = { type: 'daily' }, ...fields } = check(routineInput, input)
        if (fields.goalId) await writer.need('goals', fields.goalId)
        const profile = await db.profiles.get(store.userId)
        const id = await writer.create('routines', {
          ...fields,
          ...scheduleColumns(schedule, writer.today),
          startsOn: writer.today,
          weekStart: profile?.weekStart ?? 'monday',
        })
        if (steps) await setSteps(writer, id, check(routineSteps, steps))
        await writer.record('routines', await writer.need('routines', id), 'created')
        return id
      }),

    /**
     * Saves everything given, or nothing. `steps` replaces the steps, in this order. Those that keep their `id`
     * keep their state of today.
     */
    update: (
      id: string,
      patch: Input<typeof routinePatch>,
      steps?: Input<typeof routineSteps>,
    ): Promise<void> =>
      store.write(async (writer) => {
        const { schedule, ...fields } = check(routinePatch, patch)
        const routine = await writer.need('routines', id)
        if (fields.goalId) await writer.need('goals', fields.goalId)
        const sameCycle =
          schedule?.type === 'every_n_days' && schedule.everyNDays === routine.everyNDays
        const anchorOn = (sameCycle && routine.anchorOn) || writer.today
        const columns = schedule && scheduleColumns(schedule, anchorOn)
        await writer.save('routines', id, { ...fields, ...columns })
        if (steps) await setSteps(writer, id, check(routineSteps, steps))
      }),

    /** The user's own order, first to last. */
    setOrder: (ids: Input<typeof routineOrder>): Promise<void> =>
      store.write(async (writer) => {
        for (const [sort, id] of check(routineOrder, ids).entries()) {
          await writer.need('routines', id)
          await writer.save('routines', id, { sort })
        }
      }),

    /** Answers a step. Doing a habit step logs the habit, and opening it again takes that back. */
    markStep: async (
      id: string,
      stepId: string,
      state: StepState,
      { day, amount }: Answer = {},
    ): Promise<void> => {
      const ticked = await store.write(async (writer) => {
        const on = day ?? writer.today
        needRecent(writer, on)
        const routine = await writer.need('routines', id)
        const { routineId, habitId } = await writer.need('routine_steps', stepId)
        if (routineId !== id) throw new InputError('This item no longer exists')
        if (habitId && amount !== undefined) await setHabitAmount(writer, habitId, amount, on)
        else if (habitId && state === 'done') await tickHabit(writer, habitId, on)
        else if (habitId && state === 'open') await untickHabit(writer, habitId, on)

        const runId = fixedId('routine_runs', id, on)
        const run = await db.routine_runs.get(runId)
        const { [stepId]: _, ...others } = run?.stepStates ?? {}
        const stepStates = state === 'open' ? others : { ...others, [stepId]: state }
        const columns = { routineId: id, day: on }
        await writer.save('routine_runs', runId, { ...columns, stepStates })
        const [now] = await details([routine], on)
        if (now && now.complete !== Boolean(run?.completedAt)) {
          const completedAt = now.complete ? writer.at : null
          await writer.save('routine_runs', runId, { ...columns, completedAt })
        }
        return habitId && state === 'done' ? { habitId, day: on } : null
      })
      if (ticked) await lookForBadges(store, ticked.habitId, ticked.day)
    },

    trash: (id: string): Promise<void> =>
      store.write((writer) => trashItem(writer, 'routines', id)),

    /** Every routine as it is today, in the user's order. */
    list: async (): Promise<RoutineDetails[]> =>
      details(live(await db.routines.toArray()).sort(bySort)),

    /** The routine as it is on a day, today if none is given. */
    get: async (id: string, day?: Day): Promise<RoutineDetails | null> => {
      const routine = await db.routines.get(id)
      if (!routine || routine.deletedAt) return null
      return (await details([routine], day))[0] ?? null
    },
  }
}
