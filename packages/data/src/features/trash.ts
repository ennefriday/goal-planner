import type { Store, Writer } from '../store'
import { nameOf, type Row } from '../tables'
import { itemsUnder, live } from '../tree'
import { hasWords } from './journal'

/** What the user can see in the trash. */
const LISTED = [
  'goals',
  'plans',
  'milestones',
  'tasks',
  'habits',
  'routines',
  'journal_entries',
] as const
export type TrashTable = (typeof LISTED)[number]

const DAY = 24 * 60 * 60 * 1000
/** As in `purge_trash` on the server. */
const KEPT_DAYS = 30

const daysLeft = (deletedAt: string, now: number) =>
  Math.min(KEPT_DAYS, Math.max(0, Math.ceil(KEPT_DAYS - (now - Date.parse(deletedAt)) / DAY)))

export interface TrashItem {
  table: TrashTable
  id: string
  name: string
  deletedAt: string
  /** Days until it is gone for good. 0 when that can happen any moment. */
  daysLeft: number
  /** How many items went to the trash with it, and come back with it. */
  with: number
}

/**
 * Moves an item to the trash. A goal takes its plans and milestones along, and a plan its milestones. Tasks
 * and habits stay usable, unless `withItems` says to trash them too.
 */
export async function trashItem(
  writer: Writer,
  table: TrashTable,
  id: string,
  withItems = false,
): Promise<void> {
  const item = await writer.need(table, id)
  const { plans, milestones, tasks, habits } = await itemsUnder(writer.db, table, id)
  // The history first: once the item is in the trash, nothing may touch it.
  if (table !== 'journal_entries') await writer.record(table, item, 'trashed')
  await writer.trash(table, id)
  for (const plan of live(plans)) await writer.trash('plans', plan.id)
  for (const milestone of live(milestones)) await writer.trash('milestones', milestone.id)
  if (!withItems) return
  for (const task of live(tasks)) await writer.trash('tasks', task.id)
  for (const habit of live(habits)) await writer.trash('habits', habit.id)
}

export function trash(store: Store) {
  const { db } = store

  /** What went to the trash together with an item: it has the same time. */
  const companions = async (table: TrashTable, item: Row<TrashTable>) => {
    const under = await itemsUnder(db, table, item.id)
    return (['plans', 'milestones', 'tasks', 'habits'] as const).flatMap((child) =>
      under[child]
        .filter((row) => row.deletedAt === item.deletedAt)
        .map((row) => ({ table: child, id: row.id })),
    )
  }

  return {
    /** Newest first. What went together with an item is counted on that item, not listed again. */
    list: async (): Promise<TrashItem[]> => {
      const items: TrashItem[] = []
      const listedWithAnother = new Set<string>()
      for (const table of LISTED) {
        const rows = (await db
          .table(table)
          .where('deletedAt')
          .above('')
          .toArray()) as Row<TrashTable>[]
        for (const row of rows) {
          // Left behind by someone who opened a new entry and changed their mind.
          if (table === 'journal_entries' && !hasWords(row as Row<'journal_entries'>)) continue
          const together = await companions(table, row)
          for (const { id } of together) listedWithAnother.add(id)
          items.push({
            table,
            id: row.id,
            name: nameOf(row) ?? '',
            deletedAt: row.deletedAt ?? '',
            daysLeft: daysLeft(row.deletedAt ?? '', store.device.now()),
            with: together.length,
          })
        }
      }
      return items
        .filter((item) => !listedWithAnother.has(item.id))
        .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
    },

    /** Brings an item back, with everything that went to the trash with it. */
    restore: (table: TrashTable, id: string): Promise<void> =>
      store.write(async (writer) => {
        const item = (await db.table(table).get(id)) as Row<TrashTable> | undefined
        if (!item?.deletedAt) return
        const together = await companions(table, item)
        for (const row of [{ table, id }, ...together]) {
          await writer.save(row.table, row.id, { deletedAt: null })
        }
        if (table !== 'journal_entries') {
          await writer.record(table, item, 'restored')
        }
      }),
  }
}
