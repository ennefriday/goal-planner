import type { Day } from '@goalwren/domain'
import { habitRows, toSchedule } from '../history'
import { check, goalInput, goalPatch, goalUpdateInput, type Input, InputError } from '../input'
import type { Store, Writer } from '../store'
import type { Row } from '../tables'
import {
  bySort,
  type Goal,
  itemsUnder,
  live,
  type Place,
  placer,
  progressOf,
  updatesOf,
} from '../tree'
import { cleanText } from '../wire'
import { award } from './badges'
import { addHabit, pauseHabit, timesOf } from './habits'
import { trashItem } from './trash'

export interface GoalSummary extends Place {
  goal: Goal
  /** From 0 to 100, or null for "No steps yet". */
  progress: number | null
}

export interface TimelineDay {
  day: Day
  percent: number
}

export function goals(store: Store) {
  const { db } = store

  const checkLinks = async (writer: Writer, { categoryId }: { categoryId?: string | null }) => {
    if (categoryId) await writer.need('categories', categoryId)
  }

  return {
    create: (input: Input<typeof goalInput>): Promise<string> =>
      store.write(async (writer) => {
        const fields = check(goalInput, input)
        await checkLinks(writer, fields)
        const id = await writer.create('goals', fields)
        await writer.record('goals', { id, ...fields }, 'created')
        await award(writer, 'first_goal', fields.title)
        return id
      }),

    update: (id: string, patch: Input<typeof goalPatch>): Promise<void> =>
      store.write(async (writer) => {
        const fields = check(goalPatch, patch)
        await writer.need('goals', id)
        await checkLinks(writer, fields)
        await writer.save('goals', id, fields)
      }),

    /** With `pauseHabits`, the habits under the goal are paused too. */
    setStatus: (id: string, status: Goal['status'], { pauseHabits = false } = {}): Promise<void> =>
      store.write(async (writer) => {
        const goal = await writer.need('goals', id)
        if (goal.status !== status) {
          const completedAt = status === 'completed' ? writer.at : null
          await writer.save('goals', id, { status, completedAt })
          await writer.record('goals', goal, status)
        }
        if (status === 'completed') await award(writer, 'first_goal_completed', goal.title)
        if (!pauseHabits) return
        const { habits } = await itemsUnder(db, 'goals', id)
        for (const habit of live(habits)) await pauseHabit(writer, habit.id)
      }),

    archive: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.record('goals', await writer.need('goals', id), 'archived')
        await writer.save('goals', id, { archivedAt: writer.at })
      }),

    unarchive: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.record('goals', await writer.need('goals', id), 'unarchived')
        await writer.save('goals', id, { archivedAt: null })
      }),

    /** Its plans and milestones go too. Tasks and habits stay, unless `withItems` is set. */
    trash: (id: string, { withItems = false } = {}): Promise<void> =>
      store.write((writer) => trashItem(writer, 'goals', id, withItems)),

    /** Adds a new value to a number goal. */
    addUpdate: (goalId: string, input: Input<typeof goalUpdateInput>): Promise<string> =>
      store.write(async (writer) => {
        const { value, day = writer.today, note = null } = check(goalUpdateInput, input)
        const goal = await writer.need('goals', goalId)
        if (goal.progressMode !== 'number') throw new InputError('This goal has no number')
        const id = await writer.create('goal_updates', { goalId, value, day, note })
        await writer.startGoalOf({ goalId })
        return id
      }),

    removeUpdate: (id: string): Promise<void> =>
      store.write(async (writer) => {
        await writer.need('goal_updates', id)
        await writer.trash('goal_updates', id)
      }),

    /** Newest first. */
    updates: (goalId: string): Promise<Row<'goal_updates'>[]> => updatesOf(db, goalId),

    /** Copies a goal with everything in it, as if nothing had been done yet. Returns the new goal's id. */
    duplicate: (id: string): Promise<string> => store.write((writer) => duplicate(writer, id)),

    list: async ({ archived = false } = {}): Promise<GoalSummary[]> => {
      const place = await placer(db)
      const rows = live(await db.goals.toArray())
        .filter((goal) => Boolean(goal.archivedAt) === archived)
        .sort(bySort)
      return Promise.all(
        rows.map(async (goal) => ({
          goal,
          area: (await place({ goalId: goal.id })).area,
          progress: await progressOf(db, goal),
        })),
      )
    },

    get: async (id: string): Promise<GoalSummary | null> => {
      const goal = await db.goals.get(id)
      if (!goal || goal.deletedAt) return null
      const { area } = await (await placer(db))({ goalId: id })
      return { goal, area, progress: await progressOf(db, goal) }
    },

    /** Progress on each day it changed, oldest first, ending with today's. */
    timeline: async (id: string): Promise<TimelineDay[]> => {
      const goal = await db.goals.get(id)
      if (!goal) return []
      const today = await store.today()
      const kept = await db.goal_progress_days
        .where('[goalId+day]')
        .between([id, ''], [id, today])
        .toArray()
      const days = live(kept).map(({ day, percent }) => ({ day, percent }))
      const percent = await progressOf(db, goal)
      return percent === null ? days : [...days, { day: today, percent }]
    },
  }
}

function pick<T extends object, K extends keyof T>(row: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, row[key]])) as Pick<T, K>
}

async function duplicate(writer: Writer, id: string): Promise<string> {
  const { db, today } = writer
  const goal = await writer.need('goals', id)
  const under = await itemsUnder(db, 'goals', id)
  const kept = <T extends { deletedAt: string | null; status: string }>(rows: T[]) =>
    live(rows).filter((row) => row.status !== 'cancelled')
  // A copy that starts out overdue helps nobody, so dates that have passed are left out.
  const ahead = (day: Day | null) => (day && day >= today ? day : null)

  const title = cleanText(`${goal.title.slice(0, 293)} (copy)`)
  const newGoal = await writer.create('goals', {
    ...pick(goal, 'why', 'notes', 'categoryId', 'sort'),
    ...pick(goal, 'progressMode', 'numberStart', 'numberTarget', 'numberUnit'),
    title,
    startDate: ahead(goal.startDate),
    targetDate: ahead(goal.targetDate),
  })

  /** Where the copies are, by the id of the original. An item whose parent wasn't copied goes to the goal. */
  const copies = new Map<string, string>()
  const parentOf = <C extends string>(item: { [K in C]: string | null }, columns: readonly C[]) => {
    for (const column of columns) {
      const copy = copies.get(item[column] ?? '')
      if (copy) return { [column]: copy }
    }
    return { goalId: newGoal }
  }

  for (const plan of kept(under.plans)) {
    const copy = await writer.create('plans', {
      ...pick(plan, 'title', 'notes', 'sort'),
      startDate: ahead(plan.startDate),
      endDate: ahead(plan.endDate),
      goalId: newGoal,
    })
    copies.set(plan.id, copy)
  }
  for (const milestone of kept(under.milestones)) {
    const copy = await writer.create('milestones', {
      ...pick(milestone, 'title', 'sort'),
      dueDate: ahead(milestone.dueDate),
      ...parentOf(milestone, ['planId']),
    })
    copies.set(milestone.id, copy)
  }
  for (const task of kept(under.tasks)) {
    const dueDate = ahead(task.dueDate)
    const copy = await writer.create('tasks', {
      ...pick(task, 'title', 'notes', 'categoryId', 'sort', 'priority', 'durationMin'),
      dueDate,
      dueTime: dueDate && task.dueTime,
      ...parentOf(task, ['milestoneId', 'planId']),
    })
    copies.set(task.id, copy)
    const items = live(await db.checklist_items.where('taskId').equals(task.id).toArray())
    for (const item of items) {
      await writer.create('checklist_items', { taskId: copy, ...pick(item, 'title', 'sort') })
    }
  }
  for (const habit of live(under.habits)) {
    if (habit.status === 'ended' || habit.archivedAt) continue
    const rows = await habitRows(db, habit)
    const latest = rows.schedules.at(-1)
    if (!latest) continue
    await addHabit(writer, {
      fields: {
        ...pick(habit, 'name', 'icon', 'categoryId', 'sort', 'kind', 'unit', 'step'),
        ...parentOf(habit, ['taskId', 'milestoneId', 'planId']),
      },
      schedule: toSchedule(latest),
      targetAmount: latest.targetAmount,
      times: timesOf(rows),
    })
  }
  await writer.record('goals', { id: newGoal, title }, 'created')
  return newGoal
}
