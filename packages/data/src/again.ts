/**
 * After a restore the server is older than this device. What the device had sent since the backup was made is only here
 * by then, and so is what it had received. Both are sent again, in the words of docs/SYNC.md, "After a restore".
 */
import type { Database, Entry, FieldTimes } from './db'
import { newId } from './ids'
import { blank, type Row, TABLES, type TableName, TOGETHER } from './tables'
import { type Change, later, toSnake, toWire, type WireRow } from './wire'

/** They go when the item they belong to goes, so a removed one says nothing about what the user did. */
const BELONGING = new Set<TableName>([
  'goal_updates',
  'goal_progress_days',
  'checklist_items',
  'habit_schedules',
  'habit_times',
  'habit_pauses',
  'habit_logs',
  'routine_steps',
  'routine_runs',
  'journal_entry_tags',
])
/** Here `blank` only stands in for a value that every row brings with it. All its other values are the server's defaults. */
const NO_DEFAULT = new Set(['itemType', 'platform', 'type', 'value', 'percent'])
/** What a column points at. `itemId` points at the table named in `itemType`. */
const LINKS: Record<string, TableName> = {
  goalId: 'goals',
  planId: 'plans',
  milestoneId: 'milestones',
  taskId: 'tasks',
  habitId: 'habits',
  routineId: 'routines',
  entryId: 'journal_entries',
  tagId: 'tags',
  categoryId: 'categories',
  conflictOf: 'journal_entries',
}
const TEXT = ['title', 'body', 'plainText']
const TEXT_FIELDS = new Set(TEXT.map(toSnake))

/** Keeps when each field was last edited, for a row whose fields differ in that. For all others `updatedAt` says it. */
export async function keepTimes(
  db: Database,
  rows: { table: TableName; id: string; updatedAt: string; times: Record<string, string> }[],
): Promise<void> {
  const same: typeof rows = []
  const differ: typeof rows = []
  for (const row of rows) {
    const isSame = Object.values(row.times).every((time) => time === row.updatedAt)
    ;(isSame ? same : differ).push(row)
  }
  await db.field_times.bulkDelete(same.map(({ table, id }) => [table, id]))
  await db.field_times.bulkPut(differ.map(({ table, id, times }) => ({ table, id, times })))
}

/** The server has a change of this device, and the row with its times hasn't come back yet. */
export async function noteSent(
  db: Database,
  { table, rowId: id, change, isNew }: Entry,
  before: Row<TableName> | undefined,
  rev: number,
): Promise<void> {
  const kept = await db.field_times.get([table, id])
  const old = kept?.times ?? (isNew || !before ? {} : timesBefore(table, before))
  // A text that came too late stands beside the later one, which keeps its own time.
  const isText = 'body' in change.fields
  const at = isText ? later(old.body ?? '', change.edited_at) : change.edited_at
  const now = Object.keys(change.fields).map((field) => [
    field,
    TEXT_FIELDS.has(field) && isText ? at : change.edited_at,
  ])
  const texts = (kept?.texts ?? []).filter((text) => text.id !== change.id)
  if (isText && !change.again) texts.push(change)
  const line = change.line === undefined ? kept?.line : change.line
  await db.field_times.put({
    ...{ table, id, times: { ...old, ...Object.fromEntries(now) }, sentBy: rev },
    ...(texts.length > 0 && { texts }),
    ...(line !== undefined && { line }),
  })
}

const timesBefore = (table: TableName, { updatedAt }: Row<TableName>) =>
  Object.fromEntries(Object.keys(blank(table)).map((column) => [toSnake(column), updatedAt]))

/** Remembers that something is gone for good. A restored server may still have it, or hear of it from another device. */
export async function keepGone(
  db: Database,
  table: TableName,
  { id, rev, purged_at }: WireRow,
): Promise<void> {
  if (table === 'activity') return // the server clears it by itself
  const last: Row<TableName> | undefined = await db.table(table).get(id)
  if (BELONGING.has(table) && !last?.deletedAt) return
  await db.field_times.put({
    table,
    id,
    times: {},
    gone: { rev, at: new Date(purged_at ?? 0).toISOString() },
  })
}

/**
 * Puts everything the server may have lost at the front of the outbox: rows it had changed after number `rev`, the last
 * one in the backup. What still waited comes after it. Then everything is downloaded from the start.
 */
export function sendAgain(
  db: Database,
  { restoredAt, rev }: { restoredAt: string | null; rev: number },
): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    const waiting = await db.outbox.orderBy('seq').toArray()
    await db.outbox.clear()
    const line = (await db.state.get('sync'))?.restoredAt ?? null
    const lines = new Map(
      waiting.flatMap(({ rowId, change }) =>
        change.line === undefined ? [] : [[rowId, change.line] as const],
      ),
    )

    const touched = await db.field_times
      .filter(({ gone, sentBy }) => (gone?.rev ?? sentBy ?? 0) > rev)
      .toArray()
    const sent = new Set(touched.map(({ table, id }) => `${table}:${id}`))
    for (const { table, id, gone: end } of touched) {
      if (end) await queue(db, [changeOf(table, id, end.at, { deleted_at: end.at })])
    }
    const waits = new Set(waiting.map(({ table, rowId }) => `${table}:${rowId}`))
    // What others link to comes before them in this list.
    for (const table of TABLES) {
      const rows: Row<TableName>[] = await db
        .table(table)
        .filter((row: Row<TableName>) => row.rev > rev || sent.has(`${table}:${row.id}`))
        .toArray()
      const isCopy = (row: object) => Number('conflictOf' in row && row.conflictOf !== null)
      for (const row of rows.sort((a, b) => isCopy(a) - isCopy(b))) {
        const known = waits.has(`${table}:${row.id}`) && (await db.server_rows.get([table, row.id]))
        const base = known ? known.row : row
        const kept = await db.field_times.get([table, row.id])
        const missing = await missingLinks(db, base)
        if (missing.length > 0 && (BELONGING.has(table) || 'itemId' in base)) {
          // Half of something: the connection broke before the rest was here. A device that has all of it sends it.
          await db.table(table).delete(row.id)
          continue
        }
        // A text that was on its way already, or came back unseen, is still of the line it was then.
        const [sentAs, waitsAs] = [kept?.line, lines.get(row.id)]
        const from = sentAs !== undefined ? sentAs : waitsAs !== undefined ? waitsAs : line
        const changes = changesOf(table, base, kept, missing, from)
        if (changes.length === 0) continue
        await db.server_rows.put({ table, id: row.id, row: base })
        await queue(db, changes)
      }
    }

    for (const { seq: _, failed: __, ...entry } of waiting) await db.outbox.add(entry)
    await db.state.update('sync', { rev: 0, restoredAt, noRoomWith: undefined })
  })
}

/** The columns that point at something this device doesn't have, and hasn't heard to be gone either. */
async function missingLinks(db: Database, row: Row<TableName>): Promise<string[]> {
  const isKnown = async (table: TableName, id: unknown) =>
    (await db.table(table).where('id').equals(String(id)).count()) > 0 ||
    (await db.field_times.get([table, String(id)]))?.gone !== undefined
  const missing: string[] = []
  for (const [column, value] of Object.entries(row)) {
    if (value === null) continue
    const target = column === 'itemId' && 'itemType' in row ? row.itemType : LINKS[column]
    if (target && !(await isKnown(target, value))) missing.push(column)
    if (column === 'topTaskIds') {
      const known = await Promise.all((value as string[]).map((id) => isKnown('tasks', id)))
      if (known.includes(false)) missing.push(column)
    }
  }
  return missing
}

/**
 * A row as the changes that lead to it, oldest first. The first one has everything, dated when the row was made, in case
 * the server doesn't know the row. Each later one repeats what was edited at that moment or after it, so every field ends
 * up with its own time.
 */
function changesOf(
  table: TableName,
  row: Row<TableName>,
  kept: FieldTimes | undefined,
  leaveOut: string[],
  line: string | null,
): Change[] {
  const { id, createdAt, updatedAt, deletedAt } = row
  const times = kept?.times
  const values = row as unknown as Record<string, unknown>
  const empty = blank(table) as Record<string, unknown>
  const timeOf = (column: string) => (times ? (times[toSnake(column)] ?? createdAt) : updatedAt)
  // Without a time of its own it may never have been touched. Sending it would make an edit of it.
  const isTouched = (column: string) =>
    times?.[toSnake(column)] !== undefined ||
    (values[column] ?? null) !== empty[column] ||
    NO_DEFAULT.has(column)
  const isText = (column: string) => table === 'journal_entries' && TEXT.includes(column)

  const groups: string[][] = TOGETHER[table] ?? []
  const edited = new Map<string, string>()
  for (const column of Object.keys(empty)) {
    if (column === 'textChangeId' || isText(column)) continue
    // The name was erased with its item. The backup may still have it, and a line of history can't be changed.
    if (table === 'activity' && column === 'detail' && values.detail === null) continue
    const group = groups.find((names) => names.includes(column)) ?? [column]
    if (group.some((name) => leaveOut.includes(name))) continue
    if (group.some(isTouched)) edited.set(column, group.map(timeOf).reduce(later, createdAt))
  }
  const pick = (names: string[]) =>
    toWire(Object.fromEntries(names.map((name) => [name, values[name] ?? null])))

  // A row the server makes by itself, such as the profile, may be untouched. Then there is nothing to say.
  const moments = edited.size > 0 ? new Set([createdAt, ...edited.values()]) : []
  const changes = [...moments].sort().map((at) => {
    const names = [...edited].filter(([, time]) => time >= at).map(([column]) => column)
    return changeOf(table, id, at, pick(names))
  })
  const own = kept?.texts ?? []
  const textId = 'textChangeId' in row ? row.textChangeId : null
  if (textId && !own.some((text) => text.id === textId)) {
    changes.push({ ...changeOf(table, id, timeOf('body'), pick(TEXT)), text_id: textId, line })
  }
  // The server may have made an "other version" of these. Nobody has seen that, so it has to decide once more.
  changes.push(...own)
  const deletion = deletedAt ? timeOf('deletedAt') : times?.deleted_at
  // Last, because an edit that comes after it would bring the row back.
  if (deletion) changes.push(changeOf(table, id, deletion, { deleted_at: deletedAt }))
  return changes
}

const changeOf = (
  table: TableName,
  rowId: string,
  at: string,
  fields: Record<string, unknown>,
): Change => ({ id: newId(), table, row_id: rowId, edited_at: at, fields, again: true })

async function queue(db: Database, changes: Change[]): Promise<void> {
  for (const change of changes) {
    const { table, row_id: rowId, edited_at: at } = change
    // Marked as sent, so that no later edit is joined with it and its time stays as it is.
    const entry = { isNew: false, sent: true, clock: Date.parse(at), measured: true }
    await db.outbox.add({ table, rowId, change, ...entry })
  }
}
