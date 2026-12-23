import { milestoneProgress } from '@goalwren/domain'
import { check, type Input, milestoneInput, milestonePatch } from '../input'
import { parentColumns, type Store } from '../store'
import type { Row } from '../tables'
import { bySort, live } from '../tree'
import { award } from './badges'
import { trashItem } from './trash'

type Milestone = Row<'milestones'>
const PARENT_COLUMNS = ['goalId', 'planId'] as const

export interface MilestoneSummary {
  milestone: Milestone
  /** From 0 to 100. */
  progress: number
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
        const columns =
          parent === undefined ? {} : await parentColumns(writer, PARENT_COLUMNS, parent)
        await writer.save('milestones', id, { ...fields, ...columns })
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

    get: async (id: string): Promise<MilestoneSummary | null> => {
      const milestone = await db.milestones.get(id)
      return milestone && !milestone.deletedAt ? summarise(milestone) : null
    },
  }
}
