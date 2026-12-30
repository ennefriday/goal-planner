/**
 * The outbox: changes on their way to the server. A row with entries here always equals the server's copy
 * (kept in `server_rows`) with these entries laid over it, oldest first.
 */
import { noteSent } from './again'
import type { Database, Entry } from './db'
import { ID_COLUMNS, type Row, type TableName } from './tables'
import { type Change, fromWire, later, toSnake } from './wire'

/** Limits per call are 500 entries and 4 MB. Postgres counts more bytes than JSON.stringify gives. */
const MAX_BYTES = 2_000_000

export interface ChangeResult {
  change_id: string
  status: 'applied' | 'outdated' | 'repeat' | 'gone'
  /** The journal "other version" that came of it. It holds this text or the one it met: the later one stays. */
  copy_id?: string
}

export interface Failure {
  change_id: string
  code: string
  field: string | null
}

export const hasText = (change: Change) => 'body' in change.fields
const iso = (ms: number) => new Date(ms).toISOString()

const entriesFor = (db: Database, table: TableName, rowId: string) =>
  db.outbox.where('[table+rowId]').equals([table, rowId]).sortBy('seq')

export function overlay<T extends Row<TableName>>(row: T, change: Change): T {
  const next = { ...row, ...fromWire(change.fields) }
  next.updatedAt = later(row.updatedAt, change.edited_at)
  if (hasText(change)) Object.assign(next, { textChangeId: change.text_id ?? change.id })
  return next
}

/**
 * Adds a change to the outbox, joined with the row's last entry where that loses nothing.
 * Returns the change as it will be sent.
 */
export async function enqueue(
  db: Database,
  change: Change,
  before: Row<TableName> | undefined,
  timing: Pick<Entry, 'clock' | 'measured'>,
): Promise<Change> {
  const { table, row_id: rowId } = change
  const last = (await entriesFor(db, table, rowId)).at(-1)
  const joined = last && (await join(db, last, change))
  if (joined) {
    await db.outbox.put({ ...last, ...timing, change: joined, sent: false, failed: undefined })
    return joined
  }
  if (!last && before) await db.server_rows.put({ table, id: rowId, row: before })
  await db.outbox.add({ table, rowId, change, isNew: !before, sent: false, ...timing })
  return change
}

/**
 * The two changes as one, or null when they must stay apart. An entry has a single edit time, so older fields
 * may only join a newer time if they are being replaced anyway, or if no other device can know the row yet.
 */
async function join(db: Database, older: Entry, newer: Change): Promise<Change | null> {
  if (older.sent && !older.failed) return null
  // It may create the row on a restored server, and what comes after it has to know that.
  if (older.change.again) return null
  const { fields, base, edited_at } = older.change
  if (hasText(older.change) && hasText(newer) && newer.base !== older.change.id) return null

  const idColumns = ID_COLUMNS[older.table]?.map(toSnake)
  const replaced = Object.keys(fields).every(
    (key) => key in newer.fields || idColumns?.includes(key),
  )
  if (!replaced && !(older.isNew && !idColumns)) return null

  // The joined entry takes the older one's place in line. It can't go ahead of a row it links to.
  const values = new Set(Object.values(newer.fields).flat())
  const ahead = await db.outbox
    .where('seq')
    .above(older.seq)
    .filter((entry) => entry.isNew && values.has(entry.rowId))
    .count()
  if (ahead > 0) return null

  return {
    ...newer,
    // The server has seen the id of a refused change, so the repaired one gets another.
    id: older.failed ? newer.id : older.change.id,
    edited_at: later(edited_at, newer.edited_at),
    fields: { ...fields, ...newer.fields },
    base: hasText(older.change) ? base : newer.base,
  }
}

/**
 * Goes through the outbox in order and finds what has to wait: changes to a row whose creation was set aside,
 * and changes that link to such a row or build on such a text.
 */
function waitingLine() {
  const held = new Set<unknown>()
  return {
    mustWait: ({ rowId, change }: Entry) =>
      held.has(rowId) ||
      held.has(change.base ?? '') ||
      Object.values(change.fields)
        .flat()
        .some((value) => held.has(value)),
    hold: ({ rowId, change, isNew }: Entry) => {
      held.add(change.id)
      // What is sent again may be creating the row, too.
      if (isNew || change.again) held.add(rowId)
    },
  }
}

interface Batch {
  changes: Change[]
  /** Entries that had never been sent before this batch. */
  fresh: Set<number>
}

/** The next changes to send, oldest first, marked as sent. `serverNow` and `offset` come from the last check. */
export function takeBatch(
  db: Database,
  limit: number,
  { serverNow, offset }: { serverNow: number; offset: number },
): Promise<Batch> {
  return db.transaction('rw', db.outbox, async () => {
    const line = waitingLine()
    const taken: Entry[] = []
    const fresh = new Set<number>()
    const lastTime = new Map<string, string>()
    let bytes = 0
    for (const entry of await db.outbox.orderBy('seq').toArray()) {
      if (entry.failed || line.mustWait(entry)) {
        line.hold(entry)
        continue
      }
      if (!entry.sent) {
        let editedAt = entry.change.edited_at
        // Written with a clock nobody had checked, or one that has jumped ahead since.
        if (!entry.measured || Date.parse(editedAt) > serverNow) {
          editedAt = iso(Math.min(entry.clock + offset, serverNow))
        }
        entry.change = {
          ...entry.change,
          edited_at: later(editedAt, lastTime.get(entry.rowId) ?? ''),
        }
      }
      const size = new TextEncoder().encode(JSON.stringify(entry.change)).length
      if (taken.length === limit || (taken.length > 0 && bytes + size > MAX_BYTES)) break
      bytes += size
      lastTime.set(entry.rowId, entry.change.edited_at)
      if (!entry.sent) fresh.add(entry.seq)
      taken.push({ ...entry, sent: true })
    }
    await db.outbox.bulkPut(taken)
    return { changes: taken.map((entry) => entry.change), fresh }
  })
}

/**
 * The server has these changes. Takes them out, and settles the rows they were laid over.
 * `rev` is the server's change number after them. Returns how many there were.
 */
export function confirm(db: Database, results: ChangeResult[], rev: number): Promise<number> {
  return db.transaction('rw', db.tables, async () => {
    const answers = new Map(results.map((result) => [result.change_id, result]))
    const rows = new Map<string, { table: TableName; id: string }>()
    let count = 0
    for (const entry of await db.outbox.orderBy('seq').toArray()) {
      const answer = answers.get(entry.change.id)
      if (!answer) continue
      const { status, copy_id } = answer
      count++
      const { table, rowId: id } = entry
      await db.outbox.delete(entry.seq)
      rows.set(`${table}:${id}`, { table, id })
      if (status === 'gone') await forget(db, table, id)
      const known = await db.server_rows.get([table, id])
      if (status === 'applied' || status === 'repeat') await noteSent(db, entry, known?.row, rev)
      if (!known) continue
      const { updatedAt } = known.row
      // This text may have lost against the one that is known here. If it won, the next pull brings it.
      const mayHaveLost = copy_id !== undefined && entry.change.edited_at < updatedAt
      if (status === 'applied' && !mayHaveLost) {
        await db.server_rows.put({ ...known, row: overlay(known.row, entry.change) })
      }
      // The answer to a repeat doesn't say whether it won the first time. It did, unless this device knows of
      // a later edit. Either way the next pull brings the truth, so don't claim a newer time than we know.
      if (status === 'repeat' && updatedAt <= entry.change.edited_at) {
        await db.server_rows.put({
          ...known,
          row: { ...overlay(known.row, entry.change), updatedAt },
        })
      }
    }
    for (const { table, id } of rows.values()) await settle(db, table, id)
    await markSettled(db)
    return count
  })
}

/** Says that rows may have changed without a new `rev`. */
async function markSettled(db: Database): Promise<void> {
  const state = await db.state.get('sync')
  if (state) await db.state.put({ ...state, settled: state.settled + 1 })
}

/** Removes a row that is gone for good, with everything still waiting for it. */
export async function forget(db: Database, table: TableName, id: string): Promise<void> {
  await db.table(table).delete(id)
  await db.server_rows.delete([table, id])
  await db.outbox.where('[table+rowId]').equals([table, id]).delete()
}

/** Makes a row what the server has plus what is still waiting. A losing edit disappears here. */
async function settle(db: Database, table: TableName, id: string): Promise<void> {
  const known = await db.server_rows.get([table, id])
  if (!known) return
  const pending = await entriesFor(db, table, id)
  const row = pending.reduce((current, entry) => overlay(current, entry.change), known.row)
  await db.table(table).put(row)
  if (pending.length === 0) await db.server_rows.delete([table, id])
}

/**
 * The server refused these changes and saved nothing of the batch. Sets them aside, unless a later edit of
 * the same row already repairs one. What only failed because it needs a refused change is left waiting.
 * Returns how many entries were set aside or repaired.
 */
export function reject(db: Database, failures: Failure[], fresh: Set<number>): Promise<number> {
  return db.transaction('rw', db.tables, async () => {
    const byId = new Map(failures.map((failure) => [failure.change_id, failure]))
    const entries = await db.outbox.orderBy('seq').toArray()
    for (const entry of entries) if (fresh.has(entry.seq)) entry.sent = false
    await db.outbox.bulkPut(entries)

    const line = waitingLine()
    let handled = 0
    const used = new Set<number>()
    for (const entry of entries) {
      if (used.has(entry.seq)) continue // went into the repair of an earlier one
      const failure = byId.get(entry.change.id)
      const waits = line.mustWait(entry)
      if (failure || entry.failed || waits) line.hold(entry)
      if (!failure || waits) continue
      handled++
      const { code, field } = failure
      const refused = { ...entry, failed: { code, field: field ?? null } }
      const repairedBy = await repair(db, refused)
      if (repairedBy) used.add(repairedBy)
      else await db.outbox.put(refused)
    }
    return handled
  })
}

/** Joins a refused entry with the row's next one, if that replaces what was wrong. Returns its `seq`. */
async function repair(db: Database, refused: Entry): Promise<number | undefined> {
  const next = (await entriesFor(db, refused.table, refused.rowId)).find(
    (entry) => entry.seq > refused.seq,
  )
  const joined = next && !next.sent && (await join(db, refused, next.change))
  if (!joined) return undefined
  await db.outbox.delete(next.seq)
  await db.outbox.put({
    ...next,
    seq: refused.seq,
    change: joined,
    isNew: refused.isNew,
    failed: undefined,
  })
  if (hasText(joined)) {
    await db.journal_entries.update(refused.rowId, { textChangeId: joined.id })
  }
  return next.seq
}

/**
 * Gives up what the server refused about one row. The row goes back to the server's copy, with any other edits
 * that still wait. A row the server never got is removed, and so is everything that waits for it.
 */
export function discardRefused(db: Database, table: TableName, rowId: string): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    const line = waitingLine()
    const dropped = new Map<string, Entry>()
    for (const entry of await db.outbox.orderBy('seq').toArray()) {
      const refused = entry.failed && entry.table === table && entry.rowId === rowId
      if (!refused && !line.mustWait(entry)) continue
      line.hold(entry)
      await db.outbox.delete(entry.seq)
      const key = `${entry.table}:${entry.rowId}`
      dropped.set(key, { ...entry, isNew: entry.isNew || !!dropped.get(key)?.isNew })
    }
    for (const entry of dropped.values()) {
      if (entry.isNew) await forget(db, entry.table, entry.rowId)
      else await settle(db, entry.table, entry.rowId)
    }
    await markSettled(db)
  })
}

/** Puts everything that was set aside back in line, or only what was refused for one reason. */
export async function retryFailed(db: Database, code?: string): Promise<void> {
  await db.outbox
    .filter(({ failed }) => failed !== undefined && (!code || failed.code === code))
    .modify({ failed: undefined })
}
