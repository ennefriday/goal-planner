import type { Day, Schedule } from '@goalwren/domain'
import { scheduleColumns, toSchedule } from '../history'
import { fixedId } from '../ids'
import { check, type Input, InputError, routineInput, routinePatch, routineSteps } from '../input'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import { bySort, live, type Place, placer } from '../tree'
import { lookForBadges, tickHabit } from './habits'
import { trashItem } from './trash'

type Routine = Row<'routines'>
type StepState = 'done' | 'skipped' | 'open'

export interface RoutineStep {
  id: string
  /** Null for a simple step. */
  habitId: string | null
  title: string
  state: StepState
}

export interface RoutineOnDay extends Place {
  routine: Routine
  schedule: Schedule
  steps: RoutineStep[]
  /** Every step is done or skipped. */
  complete: boolean
}

/** A routine with its steps on a day. A habit that was ticked elsewhere shows as done. */
export async function routineOn(
  { db }: Pick<Store, 'db'>,
  routine: Routine,
  day: Day,
): Promise<Omit<RoutineOnDay, keyof Place>> {
  const rows = live(await db.routine_steps.where('routineId').equals(routine.id).toArray())
  const run = await db.routine_runs.get(fixedId('routine_runs', routine.id, day))
  const steps: RoutineStep[] = []
  for (const { id, habitId, title } of rows.sort(bySort)) {
    const habit = habitId ? await db.habits.get(habitId) : null
    if (habitId && (!habit || habit.deletedAt)) continue
    const log = habitId ? await db.habit_logs.get(fixedId('habit_logs', habitId, day)) : null
    // The habit's own log decides whether it is done, so unticking it elsewhere counts here too.
    const kept = run?.stepStates?.[id]
    const own = habitId && kept === 'done' ? undefined : kept
    const state = log?.done ? 'done' : (own ?? 'open')
    steps.push({ id, habitId, title: habit?.name ?? title ?? '', state })
  }
  const complete = steps.length > 0 && steps.every((step) => step.state !== 'open')
  return { routine, schedule: toSchedule(routine), steps, complete }
}

async function setSteps(writer: Writer, routineId: string, steps: Input<typeof routineSteps>) {
  const old = live(await writer.db.routine_steps.where('routineId').equals(routineId).toArray())
  const kept = new Set(steps.map((step) => step.id))
  for (const step of old) if (!kept.has(step.id)) await writer.trash('routine_steps', step.id)
  for (const [sort, step] of steps.entries()) {
    const habitId = 'habitId' in step ? step.habitId : null
    if (habitId) await writer.need('habits', habitId)
    const columns = { habitId, title: 'title' in step ? step.title : null, sort }
    const existing = old.find((row) => row.id === step.id)
    if (existing) await writer.save('routine_steps', existing.id, columns)
    else await writer.create('routine_steps', { routineId, ...columns })
  }
}

export function routines(store: Store) {
  const { db } = store

  return {
    create: (
      input: Input<typeof routineInput>,
      steps: Input<typeof routineSteps> = [],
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
        await setSteps(writer, id, check(routineSteps, steps))
        await writer.record('routines', await writer.need('routines', id), 'created')
        return id
      }),

    update: (id: string, patch: Input<typeof routinePatch>): Promise<void> =>
      store.write(async (writer) => {
        const { schedule, ...fields } = check(routinePatch, patch)
        const routine = await writer.need('routines', id)
        if (fields.goalId) await writer.need('goals', fields.goalId)
        const sameCycle =
          schedule?.type === 'every_n_days' && schedule.everyNDays === routine.everyNDays
        const anchorOn = (sameCycle && routine.anchorOn) || writer.today
        const columns = schedule && scheduleColumns(schedule, anchorOn)
        await writer.save('routines', id, { ...fields, ...columns })
      }),

    /** Replaces the steps, in this order. Steps that keep their `id` keep their state of today. */
    setSteps: (id: string, steps: Input<typeof routineSteps>): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('routines', id)
        await setSteps(writer, id, check(routineSteps, steps))
      }),

    /** Marks a step for today. Doing a habit step ticks the habit. */
    markStep: async (id: string, stepId: string, state: StepState): Promise<void> => {
      const ticked = await store.write(async (writer) => {
        const routine = await writer.need('routines', id)
        const step = await writer.need('routine_steps', stepId)
        if (step.routineId !== id) throw new InputError('This item no longer exists')
        if (step.habitId && state === 'done') await tickHabit(writer, step.habitId, writer.today)

        const runId = fixedId('routine_runs', id, writer.today)
        const run = await db.routine_runs.get(runId)
        const { [stepId]: _, ...others } = run?.stepStates ?? {}
        const stepStates = state === 'open' ? others : { ...others, [stepId]: state }
        const columns = { routineId: id, day: writer.today }
        await writer.save('routine_runs', runId, { ...columns, stepStates })
        const { complete } = await routineOn(store, routine, writer.today)
        if (complete !== Boolean(run?.completedAt)) {
          const completedAt = complete ? writer.at : null
          await writer.save('routine_runs', runId, { ...columns, completedAt })
        }
        return state === 'done' && step.habitId
          ? { habitId: step.habitId, day: writer.today }
          : null
      })
      if (ticked) await lookForBadges(store, ticked.habitId, ticked.day)
    },

    trash: (id: string): Promise<void> =>
      store.write((writer) => trashItem(writer, 'routines', id)),

    list: async (): Promise<Routine[]> => live(await db.routines.toArray()).sort(bySort),

    /** The routine with its steps and their states on a day, today if none is given. */
    get: async (id: string, day?: Day): Promise<RoutineOnDay | null> => {
      const routine = await db.routines.get(id)
      if (!routine || routine.deletedAt) return null
      const place = await (await placer(db))(routine)
      return { ...place, ...(await routineOn(store, routine, day ?? (await store.today()))) }
    },
  }
}
