/** Finding an item's goal and life area. Items store only their nearest parent. */
import { type GoalMeasure, goalProgress } from '@goalwren/domain'
import type { Database } from './db'
import { blank, type Row, type TableName } from './tables'

export type Goal = Row<'goals'>
export type Category = Row<'categories'>

/** Whatever parent columns an item has. */
export interface Parented {
  goalId?: string | null
  planId?: string | null
  milestoneId?: string | null
  taskId?: string | null
  categoryId?: string | null
}

export const PARENTS = {
  tasks: 'taskId',
  milestones: 'milestoneId',
  plans: 'planId',
  goals: 'goalId',
} as const

export const live = <T extends { deletedAt: string | null }>(rows: T[]) =>
  rows.filter((row) => !row.deletedAt)

export const bySort = (
  a: { sort: number | null; createdAt: string },
  b: { sort: number | null; createdAt: string },
) =>
  (a.sort ?? Number.MAX_VALUE) - (b.sort ?? Number.MAX_VALUE) ||
  a.createdAt.localeCompare(b.createdAt)

/** The goal an item belongs to, also while that goal is in the trash. */
export async function goalIdOf(db: Database, item: Parented): Promise<string | null> {
  let current: Parented | undefined = item
  while (current) {
    if (current.goalId) return current.goalId
    if (current.taskId) current = await db.tasks.get(current.taskId)
    else if (current.milestoneId) current = await db.milestones.get(current.milestoneId)
    else if (current.planId) current = await db.plans.get(current.planId)
    else return null
  }
  return null
}

export interface Place {
  /** Null for a standalone item, or while its goal is in the trash. */
  goal: Goal | null
  /**
   * The life area the item is in, as it looks on this item: with the goal's own colour, if the user gave it one.
   * Whatever is about the areas themselves reads `categories` instead.
   */
  area: Category | null
}

/** Others, for a device that hasn't received its life areas yet. */
const OTHERS: Category = {
  ...{ id: '', createdAt: '', updatedAt: '', deletedAt: null, rev: 0 },
  ...blank('categories'),
  ...{ name: 'Others', icon: 'shapes', color: 'others', isDefault: true },
}

/** The area of items whose goal is known. This is the one place that decides which colour something has. */
export function placesIn(goals: Goal[], categories: Category[]) {
  const goalById = new Map(goals.map((goal) => [goal.id, goal]))
  // A deleted area too: what is in it keeps its colour.
  const areaById = new Map(categories.map((category) => [category.id, category]))
  return (goalId: string | null, item: Parented): Place => {
    const goal = goalById.get(goalId ?? '')
    const area = areaById.get((goal ? goal.categoryId : item.categoryId) ?? '') ?? null
    if (!goal || goal.deletedAt) return { goal: null, area }
    return { goal, area: goal.color ? { ...(area ?? OTHERS), color: goal.color } : area }
  }
}

/** Finds the goal and life area of many items without asking for the same rows again. */
export async function placer(db: Database): Promise<(item: Parented) => Promise<Place>> {
  const placeOf = placesIn(...(await Promise.all([db.goals.toArray(), db.categories.toArray()])))
  return async (item) => placeOf(await goalIdOf(db, item), item)
}

/** The plans, milestones and tasks under a goal, plan or milestone, trashed ones included. */
export async function workUnder(db: Database, table: TableName, id: string) {
  const goals = table === 'goals' ? [id] : []
  const plans = await db.plans.where('goalId').anyOf(goals).toArray()
  const planIds = table === 'plans' ? [id] : idsOf(plans)
  const milestones = [
    ...(await db.milestones.where('goalId').anyOf(goals).toArray()),
    ...(await db.milestones.where('planId').anyOf(planIds).toArray()),
  ]
  const milestoneIds = table === 'milestones' ? [id] : idsOf(milestones)
  const tasks = [
    ...(await db.tasks.where('goalId').anyOf(goals).toArray()),
    ...(await db.tasks.where('planId').anyOf(planIds).toArray()),
    ...(await db.tasks.where('milestoneId').anyOf(milestoneIds).toArray()),
  ]
  return { plans, milestones, tasks }
}

/** The same, with the habits under all of it. */
export async function itemsUnder(db: Database, table: TableName, id: string) {
  const work = await workUnder(db, table, id)
  const own = (type: TableName, rows: { id: string }[]) => (table === type ? [id] : idsOf(rows))
  const habits = [
    ...(await db.habits.where('goalId').anyOf(own('goals', [])).toArray()),
    ...(await db.habits.where('planId').anyOf(own('plans', work.plans)).toArray()),
    ...(await db.habits.where('milestoneId').anyOf(own('milestones', work.milestones)).toArray()),
    ...(await db.habits.where('taskId').anyOf(own('tasks', work.tasks)).toArray()),
  ]
  return { ...work, habits }
}

const idsOf = (rows: { id: string }[]) => rows.map((row) => row.id)

/**
 * A goal's contents as progress counts them, in the user's order. Tasks in trashed plans and milestones still
 * count.
 */
export async function stepsOf(db: Database, goalId: string) {
  const work = await workUnder(db, 'goals', goalId)
  const plans = work.plans.sort(bySort)
  const milestones = work.milestones.sort(bySort)
  const tasks = work.tasks.sort(bySort)
  const withTasks = milestones.map((milestone) => ({
    ...milestone,
    tasks: tasks.filter((task) => task.milestoneId === milestone.id),
  }))
  return {
    plans: plans.map((plan) => ({
      ...plan,
      milestones: withTasks.filter((milestone) => milestone.planId === plan.id),
      tasks: tasks.filter((task) => task.planId === plan.id),
    })),
    milestones: withTasks.filter((milestone) => milestone.goalId === goalId),
    tasks: tasks.filter((task) => task.goalId === goalId),
  }
}

/** A goal's progress now, or null for "No steps yet". */
export async function progressOf(db: Database, goal: Goal): Promise<number | null> {
  return goalProgress(await measureOf(db, goal))
}

/** How a goal is measured, with everything that counts. */
export async function measureOf(db: Database, goal: Goal): Promise<GoalMeasure> {
  if (goal.progressMode === 'manual') return { mode: 'manual', percent: goal.manualProgress }
  if (goal.progressMode === 'steps') return { mode: 'steps', ...(await stepsOf(db, goal.id)) }
  const latest = (await updatesOf(db, goal.id))[0]
  return {
    mode: 'number',
    start: goal.numberStart,
    target: goal.numberTarget,
    current: latest?.value ?? null,
  }
}

/** The updates of a number goal, newest first. */
export async function updatesOf(db: Database, goalId: string): Promise<Row<'goal_updates'>[]> {
  const updates = await db.goal_updates
    .where('[goalId+day]')
    .between([goalId, ''], [goalId, '\uffff'])
    .toArray()
  return live(updates).sort(
    (a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt),
  )
}
