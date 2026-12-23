import { planProgress } from '@goalwren/domain'
import { check, type Input, planInput, planPatch } from '../input'
import { parentColumns, type Store } from '../store'
import type { Row } from '../tables'
import { bySort, live, workUnder } from '../tree'
import { trashItem } from './trash'

type Plan = Row<'plans'>

export interface PlanSummary {
  plan: Plan
  /** From 0 to 100, or null for "No steps yet". */
  progress: number | null
}

export function plans(store: Store) {
  const { db } = store

  const summarise = async (plan: Plan): Promise<PlanSummary> => {
    const { milestones, tasks } = await workUnder(db, 'plans', plan.id)
    const progress = planProgress({
      ...plan,
      milestones: milestones.map((milestone) => ({
        ...milestone,
        tasks: tasks.filter((task) => task.milestoneId === milestone.id),
      })),
      tasks: tasks.filter((task) => task.planId === plan.id),
    })
    return { plan, progress }
  }

  return {
    create: (input: Input<typeof planInput>): Promise<string> =>
      store.write(async (writer) => {
        const { parent = null, ...fields } = check(planInput, input)
        const columns = await parentColumns(writer, ['goalId'], parent)
        const id = await writer.create('plans', { ...fields, ...columns })
        await writer.record('plans', { id, ...fields, ...columns }, 'created')
        return id
      }),

    update: (id: string, patch: Input<typeof planPatch>): Promise<void> =>
      store.write(async (writer) => {
        const { parent, ...fields } = check(planPatch, patch)
        await writer.need('plans', id)
        const columns = parent === undefined ? {} : await parentColumns(writer, ['goalId'], parent)
        await writer.save('plans', id, { ...fields, ...columns })
      }),

    setStatus: (id: string, status: Plan['status']): Promise<void> =>
      store.write(async (writer) => {
        const plan = await writer.need('plans', id)
        if (plan.status === status) return
        await writer.save('plans', id, { status })
        await writer.record('plans', plan, status)
      }),

    /** Its milestones go too. Tasks and habits stay, unless `withItems` is set. */
    trash: (id: string, { withItems = false } = {}): Promise<void> =>
      store.write((writer) => trashItem(writer, 'plans', id, withItems)),

    /** The plans of a goal, or with null the ones without a goal. */
    list: async (goalId: string | null): Promise<PlanSummary[]> => {
      const rows = goalId
        ? await db.plans.where('goalId').equals(goalId).toArray()
        : (await db.plans.toArray()).filter((plan) => !plan.goalId)
      return Promise.all(live(rows).sort(bySort).map(summarise))
    },

    get: async (id: string): Promise<PlanSummary | null> => {
      const plan = await db.plans.get(id)
      return plan && !plan.deletedAt ? summarise(plan) : null
    },
  }
}
