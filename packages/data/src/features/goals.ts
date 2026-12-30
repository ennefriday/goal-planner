import {
  type Day,
  type GoalMeasure,
  goalProgress,
  type NextStep,
  nextSteps,
} from '@goalwren/domain'
import { habitRows, pauseNow, toSchedule } from '../history'
import {
  check,
  goalInput,
  goalOrder,
  goalPatch,
  goalUpdateInput,
  type Input,
  InputError,
} from '../input'
import type { Store, Writer } from '../store'
import { blank, type Columns, type Row } from '../tables'
import {
  bySort,
  type Goal,
  itemsUnder,
  live,
  measureOf,
  type Place,
  placer,
  progressOf,
  stepsOf,
  updatesOf,
} from '../tree'
import { cleanText } from '../wire'
import { award } from './badges'
import { addHabit, type HabitSummary, habits, pauseHabit, resumeHabit, timesOf } from './habits'
import { type MilestoneSummary, milestones } from './milestones'
import { type TaskSummary, tasks } from './tasks'
import { trashItem } from './trash'

export interface GoalSummary extends Place {
  goal: Goal
  /** From 0 to 100, or null for "No steps yet". */
  progress: number | null
  /** What the progress is worked out from. */
  measure: GoalMeasure
}

export interface GoalDetails extends GoalSummary {
  /** The first things to do, by date. */
  next: NextStep<TaskSummary, MilestoneSummary>[]
  /** Linked anywhere under the goal, archived ones left out. */
  habits: HabitSummary[]
  /** Newest first. */
  updates: Row<'goal_updates'>[]
  timeline: TimelineDay[]
  /** Its start date, or else the day it was added. */
  startedOn: Day
  completedOn: Day | null
  /** Everything under it that is not in the trash. */
  counts: { plans: number; milestones: number; tasks: number; habits: number }
}

export interface StatusOptions {
  /** Pauses the running habits under the goal, or only the ones named. */
  pauseHabits?: boolean | readonly string[]
  /** Resumes the paused habits under the goal, or only the ones named. */
  resumeHabits?: boolean | readonly string[]
}

const NEXT = 3

/** What a goal must hold to, whichever of its fields was edited. */
function checkGoal(goal: Columns<'goals'>, changed: Partial<Columns<'goals'>>): void {
  const refuse = (field: string, message: string) => {
    throw new InputError(message, { [field]: message })
  }
  // Only looked at when one of them changes: an older mistake must not stop a new name.
  const changes = (...fields: (keyof Columns<'goals'>)[]) =>
    fields.some((field) => changed[field] !== undefined)
  if (changes('startDate', 'targetDate') && goal.startDate && goal.targetDate) {
    if (goal.targetDate < goal.startDate) refuse('targetDate', 'The deadline is before the start')
  }
  if (changes('progressMode', 'numberStart', 'numberTarget') && goal.progressMode === 'number') {
    if (goal.numberTarget === null) refuse('numberTarget', 'Enter a number')
    if (goal.numberTarget === (goal.numberStart ?? 0)) {
      refuse('numberTarget', 'The target is the same as the start')
    }
  }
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

  const timeline = async ({ id }: Goal, percent: number | null): Promise<TimelineDay[]> => {
    const today = await store.today()
    const kept = await db.goal_progress_days
      .where('[goalId+day]')
      .between([id, ''], [id, today])
      .toArray()
    const days = live(kept).map((row) => ({ day: row.day, percent: row.percent }))
    return percent === null ? days : [...days, { day: today, percent }]
  }

  const nextOf = async (id: string): Promise<GoalDetails['next']> => {
    const steps = nextSteps(await stepsOf(db, id)).slice(0, NEXT)
    const found = await Promise.all(
      steps.map(async ({ type, item }) => {
        if (type === 'milestone') {
          const milestone = await milestones(store).get(item.id)
          return milestone && { type, item: milestone }
        }
        const task = await tasks(store).get(item.id)
        if (!task) return null
        const { checklist, ...rest } = task
        const done = checklist.filter((line) => line.done).length
        return { type, item: { ...rest, checklist: { done, total: checklist.length } } }
      }),
    )
    return found.filter((step) => step !== null)
  }

  return {
    create: (input: Input<typeof goalInput>): Promise<string> =>
      store.write(async (writer) => {
        const fields = check(goalInput, input)
        await checkLinks(writer, fields)
        checkGoal({ ...blank('goals'), ...fields }, fields)
        const id = await writer.create('goals', fields)
        await writer.record('goals', { id, ...fields }, 'created')
        await award(writer, 'first_goal', fields.title)
        return id
      }),

    update: (id: string, patch: Input<typeof goalPatch>): Promise<void> =>
      store.write(async (writer) => {
        const fields = check(goalPatch, patch)
        const before = await writer.need('goals', id)
        await checkLinks(writer, fields)
        const given = Object.entries(fields).filter(([, value]) => value !== undefined)
        checkGoal({ ...before, ...Object.fromEntries(given) }, fields)
        await writer.save('goals', id, fields)
        if (fields.manualProgress) await writer.startGoalOf({ goalId: id })
      }),

    /**
     * The user's own order, first to last. Goals that are not named, such as the ones a filter hides, keep
     * their places.
     */
    setOrder: (ids: Input<typeof goalOrder>): Promise<void> =>
      store.write(async (writer) => {
        const named = check(goalOrder, ids)
        const all = live(await db.goals.toArray()).sort(bySort)
        const waiting = named.filter((id) => all.some((goal) => goal.id === id))
        for (const [sort, goal] of all.entries()) {
          const id = named.includes(goal.id) ? (waiting.shift() ?? goal.id) : goal.id
          await writer.save('goals', id, { sort })
        }
      }),

    /** Can pause or resume the habits under the goal too. Returns the ones it did, for undoing it. */
    setStatus: (
      id: string,
      status: Goal['status'],
      { pauseHabits = false, resumeHabits = false }: StatusOptions = {},
    ): Promise<string[]> =>
      store.write(async (writer) => {
        const goal = await writer.need('goals', id)
        if (goal.status !== status) {
          const completedAt = status === 'completed' ? writer.at : null
          await writer.save('goals', id, { status, completedAt })
          await writer.record('goals', goal, status)
        }
        if (status === 'completed') await award(writer, 'first_goal_completed', goal.title)
        const chosen = pauseHabits || resumeHabits
        if (!chosen) return []
        const changed: string[] = []
        for (const habit of live((await itemsUnder(db, 'goals', id)).habits)) {
          if (Array.isArray(chosen) && !chosen.includes(habit.id)) continue
          if (habit.archivedAt || !(await isPaused(writer, habit.id, !pauseHabits))) continue
          await (pauseHabits ? pauseHabit : resumeHabit)(writer, habit.id)
          changed.push(habit.id)
        }
        return changed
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

    /** Brings back an update that was removed. */
    restoreUpdate: (id: string): Promise<void> =>
      store.write(async (writer) => {
        const update = await db.goal_updates.get(id)
        if (!update?.deletedAt) return
        await writer.need('goals', update.goalId)
        await writer.save('goal_updates', id, { deletedAt: null })
      }),

    /** Newest first. */
    updates: (goalId: string): Promise<Row<'goal_updates'>[]> => updatesOf(db, goalId),

    /** Copies a goal with everything in it, as if nothing had been done yet. Returns the new goal's id. */
    duplicate: (id: string): Promise<string> => store.write((writer) => duplicate(writer, id)),

    /** Without `archived`, the ones that are not. */
    list: async ({
      archived = false,
    }: {
      archived?: boolean | 'both'
    } = {}): Promise<GoalSummary[]> => {
      const place = await placer(db)
      const rows = live(await db.goals.toArray())
        .filter((goal) => archived === 'both' || Boolean(goal.archivedAt) === archived)
        .sort(bySort)
      return Promise.all(
        rows.map(async (goal) =>
          summarise(goal, (await place({ goalId: goal.id })).area, await measureOf(db, goal)),
        ),
      )
    },

    get: async (id: string): Promise<GoalSummary | null> => {
      const goal = await db.goals.get(id)
      if (!goal || goal.deletedAt) return null
      const { area } = await (await placer(db))({ goalId: id })
      return summarise(goal, area, await measureOf(db, goal))
    },

    /** Everything a goal's own page shows, read at once so its parts always agree. */
    details: async (id: string): Promise<GoalDetails | null> => {
      const goal = await db.goals.get(id)
      if (!goal || goal.deletedAt) return null
      const { area } = await (await placer(db))({ goalId: id })
      const summary = summarise(goal, area, await measureOf(db, goal))
      const under = await itemsUnder(db, 'goals', id)
      const linked = new Set(live(under.habits).map((habit) => habit.id))
      return {
        ...summary,
        next: await nextOf(id),
        habits: (await habits(store).list()).filter(({ habit }) => linked.has(habit.id)),
        updates: await updatesOf(db, id),
        timeline: await timeline(goal, summary.progress),
        startedOn: goal.startDate ?? (await store.dayOf(goal.createdAt)),
        completedOn: goal.completedAt && (await store.dayOf(goal.completedAt)),
        counts: {
          plans: live(under.plans).length,
          milestones: live(under.milestones).length,
          tasks: live(under.tasks).length,
          habits: linked.size,
        },
      }
    },

    /** Progress on each day it changed, oldest first, ending with today's. */
    timeline: async (id: string): Promise<TimelineDay[]> => {
      const goal = await db.goals.get(id)
      return goal ? timeline(goal, await progressOf(db, goal)) : []
    },
  }
}

const summarise = (goal: Goal, area: GoalSummary['area'], measure: GoalMeasure): GoalSummary => ({
  goal,
  area,
  measure,
  progress: goalProgress(measure),
})

/** Is this habit paused, or with `wanted` false, running? A pause from tomorrow counts. An ended one is neither. */
async function isPaused({ db, today }: Writer, id: string, wanted: boolean): Promise<boolean> {
  const habit = await db.habits.get(id)
  if (!habit || habit.status === 'ended') return false
  const { history } = await habitRows(db, habit, { logs: false })
  return (habit.status === 'paused' || pauseNow(history.pauses, today) !== null) === wanted
}

function pick<T extends object, K extends keyof T>(row: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, row[key]])) as Pick<T, K>
}

async function duplicate(writer: Writer, id: string): Promise<string> {
  const { db, today } = writer
  const goal = await writer.need('goals', id)
  const under = await itemsUnder(db, 'goals', id)
  // Everything here is made in one moment, so its order has to be written down.
  const inOrder = <T extends Parameters<typeof bySort>[0] & { deletedAt: string | null }>(
    rows: T[],
  ) =>
    live(rows)
      .sort(bySort)
      .map((row, sort) => ({ ...row, sort }))
  const kept = <
    T extends Parameters<typeof bySort>[0] & { deletedAt: string | null; status: string },
  >(
    rows: T[],
  ) => inOrder(rows).filter((row) => row.status !== 'cancelled')
  // A copy that starts out overdue helps nobody, so dates that have passed are left out.
  const ahead = (day: Day | null) => (day && day >= today ? day : null)

  const title = cleanText(`${goal.title.slice(0, 293)} (copy)`)
  const newGoal = await writer.create('goals', {
    ...pick(goal, 'why', 'notes', 'categoryId', 'color', 'sort'),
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
      // A moment that was chosen belongs to the first time around.
      remind: task.remind === 'chosen' ? null : task.remind,
      ...parentOf(task, ['milestoneId', 'planId']),
    })
    copies.set(task.id, copy)
    const items = inOrder(await db.checklist_items.where('taskId').equals(task.id).toArray())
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
