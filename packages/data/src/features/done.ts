import type { Day, Period } from '@goalwren/domain'
import type { Store } from '../store'
import { live, type Place, placer } from '../tree'

/** One thing that was done on a day. */
export interface DoneItem extends Place {
  kind: 'habit' | 'routine' | 'task'
  id: string
  day: Day
}

/**
 * Everything done in a period, by day: a habit once for each day, a task on the day it was finished, and a routine
 * for its simple steps. What is in the trash is left out. This is what Progress calls "Done" (docs/ANALYTICS.md).
 */
export async function doneIn(store: Store, { start, end }: Period): Promise<DoneItem[]> {
  const { db } = store
  const [habits, logs, tasks, routines, steps, runs, place] = await Promise.all([
    db.habits.toArray(),
    store.logs.all(await store.today()),
    db.tasks.where('completedDay').between(start, end, true, true).toArray(),
    db.routines.toArray(),
    db.routine_steps.toArray(),
    db.routine_runs.where('day').between(start, end, true, true).toArray(),
    placer(db),
  ])
  const habitById = new Map(live(habits).map((habit) => [habit.id, habit]))
  const routineById = new Map(live(routines).map((routine) => [routine.id, routine]))
  // Steps that were taken off since still say what a run was about.
  const simple = new Set(steps.filter((step) => !step.habitId).map((step) => step.id))

  const found = [
    ...live(logs)
      .filter(({ day, done }) => done && day >= start && day <= end)
      .map(({ day, habitId }) => ({ kind: 'habit' as const, day, item: habitById.get(habitId) })),
    ...live(runs)
      .filter(({ completedAt, stepStates }) => {
        return completedAt && Object.keys(stepStates ?? {}).some((id) => simple.has(id))
      })
      .map(({ day, routineId }) => {
        return { kind: 'routine' as const, day, item: routineById.get(routineId) }
      }),
    ...live(tasks)
      .filter(({ status }) => status === 'done')
      .map((item) => ({ kind: 'task' as const, day: item.completedDay ?? '', item })),
  ]
  // A habit was done on many days, and its place is the same on all of them.
  const items = new Set(found.flatMap(({ item }) => (item ? [item] : [])))
  const places = new Map(
    await Promise.all([...items].map(async (item) => [item, await place(item)] as const)),
  )
  const all = found.flatMap(({ kind, day, item }) => {
    const at = item && places.get(item)
    return at ? [{ kind, day, id: item.id, ...at }] : []
  })
  return all.sort((a, b) => a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind))
}
