import { keepGone, keepTimes } from './again'
import type { Database, SyncState } from './db'
import { forget, overlay } from './outbox'
import { isTable, type Row, type TableName } from './tables'
import { fromWire, type WireRow } from './wire'

export interface Incoming {
  table: string
  row: WireRow
}

/** Saves rows from the server together with what they change about the sync state, or neither. */
export function saveIncoming(
  db: Database,
  incoming: Incoming[],
  state: Partial<SyncState>,
): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    const waiting = new Set<string>()
    await db.outbox.orderBy('[table+rowId]').eachUniqueKey((key) => waiting.add(String(key)))
    const ready = new Map<TableName, Row<TableName>[]>()
    const edited: Parameters<typeof keepTimes>[1] = []

    for (const { table, row: wire } of incoming) {
      if (!isTable(table)) continue // from a newer server. The version that knows it downloads again
      if (wire.purged_at) {
        await keepGone(db, table, wire)
        await forget(db, table, wire.id)
        continue
      }
      let row = fromWire(wire) as unknown as Row<TableName>
      const times = (wire.field_times ?? {}) as Record<string, string>
      edited.push({ table, id: row.id, updatedAt: row.updatedAt, times })
      if (waiting.has(String([table, wire.id]))) {
        await db.server_rows.put({ table, id: wire.id, row })
        const entries = db.outbox.where('[table+rowId]').equals([table, wire.id])
        for (const entry of await entries.sortBy('seq')) row = overlay(row, entry.change)
      }
      const rows = ready.get(table) ?? []
      ready.set(table, rows)
      rows.push(row)
    }

    for (const [table, rows] of ready) await db.table(table).bulkPut(rows)
    await keepTimes(db, edited)
    await db.state.update('sync', state)
  })
}
