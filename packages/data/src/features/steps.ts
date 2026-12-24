import { milestoneProgress, planProgress, stepTree } from '@goalwren/domain'
import type { Store } from '../store'
import type { Row } from '../tables'
import { bySort, itemsUnder, live, PARENTS, type Place, placer, workUnder } from '../tree'
import { type HabitSummary, habits } from './habits'
import type { TaskSummary } from './tasks'

/** What steps can be under. */
export interface StepParent {
  type: 'goals' | 'plans' | 'milestones'
  id: string
}

export type StepTask = Pick<TaskSummary, 'task' | 'goal' | 'area' | 'checklist'>

export interface MilestoneNode {
  milestone: Row<'milestones'>
  /** From 0 to 100. */
  progress: number
  tasks: StepTask[]
}

export interface PlanNode {
  plan: Row<'plans'>
  /** From 0 to 100, or null for "No steps yet". */
  progress: number | null
  milestones: MilestoneNode[]
  /** Tasks directly under the plan. */
  tasks: StepTask[]
}

/** Everything under a goal, plan or milestone, each under its nearest parent, in the user's own order. */
export interface StepNodes extends Place {
  plans: PlanNode[]
  milestones: MilestoneNode[]
  tasks: StepTask[]
}

export function steps(store: Store) {
  const { db } = store

  /** How many checklist items each task has, and how many of them are done. */
  const checklists = async (taskIds: string[]) => {
    const counts = new Map(taskIds.map((id) => [id, { done: 0, total: 0 }]))
    const items = await db.checklist_items.where('taskId').anyOf(taskIds).toArray()
    for (const item of live(items)) {
      const count = counts.get(item.taskId)
      if (!count) continue
      count.total++
      if (item.done) count.done++
    }
    return counts
  }

  return {
    /** All of it in one read, so a whole goal is on the screen at once. */
    under: async (of: StepParent): Promise<StepNodes> => {
      const rows = await workUnder(db, of.type, of.id)
      const tree = stepTree({
        plans: rows.plans.sort(bySort),
        milestones: rows.milestones.sort(bySort),
        tasks: rows.tasks.sort(bySort),
      })
      const place = await (await placer(db))({ [PARENTS[of.type]]: of.id })
      const counts = await checklists(live(rows.tasks).map((task) => task.id))

      const toTask = (task: Row<'tasks'>): StepTask => ({
        ...place,
        task,
        checklist: counts.get(task.id) ?? { done: 0, total: 0 },
      })
      const toMilestone = ({ milestone, tasks }: (typeof tree.milestones)[number]) => ({
        milestone,
        progress: milestoneProgress({ ...milestone, tasks }),
        tasks: tasks.map(toTask),
      })
      return {
        ...place,
        plans: tree.plans.map(({ plan, milestones, tasks }) => ({
          plan,
          progress: planProgress({
            ...plan,
            milestones: milestones.map((m) => ({ ...m.milestone, tasks: m.tasks })),
            tasks,
          }),
          milestones: milestones.map(toMilestone),
          tasks: tasks.map(toTask),
        })),
        milestones: tree.milestones.map(toMilestone),
        tasks: tree.tasks.map(toTask),
      }
    },

    /** The habits anywhere under a goal, plan or milestone. */
    habits: async (of: StepParent): Promise<HabitSummary[]> => {
      const under = live((await itemsUnder(db, of.type, of.id)).habits)
      if (under.length === 0) return []
      const ids = new Set(under.map((habit) => habit.id))
      return (await habits(store).list()).filter(({ habit }) => ids.has(habit.id))
    },

    /** What to restore to get an item back from the trash: itself, or what it was deleted together with. */
    trashed: async ({ type, id }: StepParent) => {
      let table = type
      let row: Row<StepParent['type']> | undefined = await db[table].get(id)
      if (!row?.deletedAt) return null
      const { title: name, deletedAt } = row
      while (table !== 'goals') {
        const { planId = null, goalId } = row as Partial<Row<'milestones'>>
        const above: StepParent['type'] = planId ? 'plans' : 'goals'
        const parent = await db[above].get(planId ?? goalId ?? '')
        if (parent?.deletedAt !== deletedAt) break
        table = above
        row = parent
      }
      return { name, restore: { type: table, id: row.id, name: row.title } }
    },

    /** What deleting it takes along, or can. */
    counts: async (of: StepParent) => {
      const under = await itemsUnder(db, of.type, of.id)
      return {
        plans: live(under.plans).length,
        milestones: live(under.milestones).length,
        tasks: live(under.tasks).length,
        habits: live(under.habits).length,
      }
    },
  }
}
