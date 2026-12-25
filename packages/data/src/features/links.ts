/** What a plan, milestone, task or habit can belong to. */
import type { Store } from '../store'
import type { Row } from '../tables'
import { bySort, type Category, live, type Parented, placer } from '../tree'

/** From the top down. An item can only sit under one of an earlier type. */
const TYPES = ['goals', 'plans', 'milestones', 'tasks'] as const
export type LinkType = (typeof TYPES)[number]

export interface LinkOption {
  type: LinkType
  id: string
  title: string
  /** The life area that gives it its colour. */
  area: Category | null
  under: LinkOption[]
}

const FINISHED = ['completed', 'done', 'cancelled']
const isOpen = (row: Row<LinkType>) =>
  !FINISHED.includes(row.status) && !('archivedAt' in row && row.archivedAt)
const parentOf = ({ milestoneId, planId, goalId }: Parented) =>
  milestoneId ?? planId ?? goalId ?? null

export const links = (store: Store) => ({
  /**
   * Every unfinished item of these types as a tree: goals first, then whatever has no goal. The `chosen` one is
   * always there with everything above it, so a form can show what an item belongs to now.
   */
  tree: async (types: readonly LinkType[], chosen: string | null = null): Promise<LinkOption[]> => {
    const tables = await Promise.all(
      TYPES.filter((type) => types.includes(type)).map(async (type) => {
        const rows = live((await store.db.table(type).toArray()) as Row<LinkType>[])
        return rows.sort(bySort).map((row) => ({ type, row, parent: parentOf(row as Parented) }))
      }),
    )
    const all = new Map(tables.flat().map((node) => [node.row.id, node]))
    const line = new Set<string>()
    for (let id = chosen; id; id = all.get(id)?.parent ?? null) line.add(id)
    const nodes = [...all.values()].filter(({ row }) => isOpen(row) || line.has(row.id))
    const shown = new Set(nodes.map(({ row }) => row.id))
    const place = await placer(store.db)
    const areas = new Map(
      await Promise.all(
        nodes.map(async ({ type, row }) => {
          const { area } = await place(type === 'goals' ? { goalId: row.id } : (row as Parented))
          return [row.id, area] as const
        }),
      ),
    )

    const under = (parent: string | null): LinkOption[] =>
      nodes
        // What sits under something finished, or in the trash, is found at the top.
        .filter((node) => (shown.has(node.parent ?? '') ? node.parent : null) === parent)
        .map(({ type, row }) => ({
          type,
          id: row.id,
          title: row.title,
          area: areas.get(row.id) ?? null,
          under: under(row.id),
        }))
    return under(null)
  },
})
