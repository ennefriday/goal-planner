import { milestoneProgress } from '@goalwren/domain'
import { check, type Input, itemOrder, milestoneInput, milestonePatch } from '../input'
import { parentColumns, type Store } from '../store'
import type { Row } from '../tables'
import { bySort, live, type Place, placer } from '../tree'
import { award } from './badges'
import { trashItem } from './trash'

type Milestone = Row<'milestones'>
const PARENT_COLUMNS = ['goalId', 'planId'] as const

export interface MilestoneSummary {
  milestone: Milestone
  /** From 0 to 100. */
  progress: number
}

export interface MilestoneDetails extends MilestoneSummary, Place {
  /** The plan it is in, unless it sits right under a goal or alone. */
  plan: Row<'plans'> | null
}

export function milestones(store: Store) {
  const { db } = store

  const summarise = async (milestone: Milestone): Promise<MilestoneSummary> => {
    const tasks = await db.tasks.where('milestoneId').equals(milestone.id).toArray()
    return { milestone, progress: milestoneProgress({ ...milestone, tasks }) }
  }

  return {
    create: (input: Input<typeof milestoneInput>): Promise<string> =>
      store.write(async (writer) => {
        const { parent = null, ...fields } = check(milestoneInput, input)
        const columns = await parentColumns(writer, PARENT_COLUMNS, parent)
        const id = await writer.create('milestones', { ...fields, ...columns })
        await writer.record('milestones', { id, ...fields, ...columns }, 'created')
        return id
      }),

    update: (id: string, patch: Input<typeof milestonePatch>): Promise<void> =>
      store.write(async (writer) => {
        const { parent, ...fields } = check(milestonePatch, patch)
        await writer.need('milestones', id)
        // In its new place it comes last, not wherever its old number would put it.
        const columns =
          parent === undefined
            ? {}
            : { sort: null, ...(await parentColumns(writer, PARENT_COLUMNS, parent)) }
        await writer.save('milestones', id, { ...columns, ...fields })
      }),

    /** The user's own order within a plan or goal, first to last. */
    setOrder: (ids: Input<typeof itemOrder>): Promise<void> =>
      store.write(async (writer) => {
        for (const [sort, id] of check(itemOrder, ids).entries()) {
          await writer.need('milestones', id)
          await writer.save('milestones', id, { sort })
        }
      }),

    setStatus: (id: string, status: Milestone['status']): Promise<void> =>
      store.write(async (writer) => {
        const milestone = await writer.need('milestones', id)
        if (milestone.status === status) return
        const completedAt = status === 'completed' ? writer.at : null
        await writer.save('milestones', id, { status, completedAt })
        await writer.record('milestones', milestone, status)
        if (status !== 'completed') return
        await writer.startGoalOf(milestone)
        await award(writer, 'first_milestone', milestone.title)
      }),

    /** Its tasks and habits stay, unless `withItems` is set. */
    trash: (id: string, { withItems = false } = {}): Promise<void> =>
      store.write((writer) => trashItem(writer, 'milestones', id, withItems)),

    /** The milestones directly under a goal or plan, or with null the standalone ones. */
    list: async (
      parent: { type: 'goals' | 'plans'; id: string } | null,
    ): Promise<MilestoneSummary[]> => {
      const rows = parent
        ? await db.milestones
            .where(parent.type === 'goals' ? 'goalId' : 'planId')
            .equals(parent.id)
            .toArray()
        : (await db.milestones.toArray()).filter((m) => !m.goalId && !m.planId)
      return Promise.all(live(rows).sort(bySort).map(summarise))
    },

    get: async (id: string): Promise<MilestoneDetails | null> => {
      const milestone = await db.milestones.get(id)
      if (!milestone || milestone.deletedAt) return null
      const place = await placer(db)
      const plan = milestone.planId ? await db.plans.get(milestone.planId) : undefined
      return {
        ...(await summarise(milestone)),
        ...(await place(milestone)),
        plan: plan && !plan.deletedAt ? plan : null,
      }
    },
  }
}
