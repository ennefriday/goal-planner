import Dexie, { type Table } from 'dexie'
import type { Room } from './sync/transport'
import type { Row, TableName } from './tables'
import type { Change } from './wire'

/** A change waiting to be sent, exactly as it will be sent. */
export interface Entry {
  seq: number
  table: TableName
  rowId: string
  change: Change
  /** This change creates the row. Changes that need the row wait for it. */
  isNew: boolean
  /** The device's own clock at the edit, and whether it had been compared with the server's by then. */
  clock: number
  measured: boolean
  /** It may have reached the server. From here on it is never altered. */
  sent: boolean
  /** Refused by the server, and set aside until the user acts. */
  failed?: { code: string; field: string | null }
}

/** A row as the server last had it, kept while the device holds unsent changes to it. */
interface ServerRow {
  table: TableName
  id: string
  row: Row<TableName>
}

/** What the server said about a row, beyond the row itself. Only needed if it is ever put back from a backup. */
export interface FieldTimes {
  table: TableName
  id: string
  /** When each field was last edited, by the server's names. Missing means never since the row was made. */
  times: Record<string, string>
  /** The server took a change of this device by this number, and what came of it hasn't been fetched yet. */
  sentBy?: number
  /** The `line` of a text that was sent again. Until the row comes back, nobody knows what the server made of it. */
  line?: string | null
  /** Journal texts the server took, while this device hasn't fetched yet what came of them. */
  texts?: Change[]
  /** The row is gone for good, since this change number and moment. */
  gone?: { rev: number; at: string }
}

export interface SyncState {
  id: 'sync'
  /** The last change number this device has received. */
  rev: number
  /** Server time minus device time in milliseconds, and the device time it was measured at. */
  offset: number | null
  measuredAt: number
  lastSyncAt: string | null
  /** Goes up whenever rows may have changed without a new `rev` or an edit. */
  settled: number
  /** The server's last restore from a backup that this device knows of. Undefined until a server has been asked. */
  restoredAt?: string | null
  /** While a new device downloads: is Today's data here, and is all of it? */
  todayReady: boolean
  complete: boolean
  /** How full the account was when the server was last asked, and when that was by the device's clock. */
  room?: Room & { at: number }
  /** How much was free when the server last had no room for a change. */
  noRoomWith?: number
  /** Keys of badges earned on this device that it has not celebrated yet. */
  unseen?: string[]
}

export const NEW_STATE: SyncState = {
  id: 'sync',
  rev: 0,
  offset: null,
  measuredAt: 0,
  lastSyncAt: null,
  settled: 0,
  todayReady: false,
  complete: false,
}

export type Database = Dexie & { [T in TableName]: Table<Row<T>, string> } & {
  outbox: Table<Entry, number, Omit<Entry, 'seq'> & { seq?: number }>
  server_rows: Table<ServerRow, [string, string]>
  field_times: Table<FieldTimes, [string, string]>
  state: Table<SyncState, string>
}

/**
 * One database per account, so accounts never mix.
 *
 * Changing it later: never edit a version that has been released. Add `version(n + 1).stores({...})` with only
 * the tables that differ. A new column needs no version, unless it gets an index. A new synced table also needs
 * `.upgrade((tx) => tx.table('state').update('sync', { rev: 0 }))`: its rows may have been skipped by the
 * older app, and only a new download brings them. Outbox entries must stay as they are.
 */
export function createDatabase(userId: string): Database {
  // Not opened by itself: after signing out in another tab, this tab must not bring the database back.
  const db = new Dexie(`goalwren-${userId}`, { autoOpen: false, cache: 'disabled' }) as Database
  db.version(1).stores({
    profiles: 'id',
    notification_settings: 'id',
    devices: 'id',
    categories: 'id',
    goals: 'id, deletedAt',
    goal_updates: 'id, [goalId+day]',
    goal_progress_days: 'id, [goalId+day]',
    plans: 'id, goalId, deletedAt',
    milestones: 'id, goalId, planId, deletedAt',
    tasks: 'id, goalId, planId, milestoneId, [status+dueDate], completedDay, deletedAt',
    checklist_items: 'id, taskId',
    habits: 'id, goalId, planId, milestoneId, taskId, deletedAt',
    habit_schedules: 'id, habitId',
    habit_times: 'id, habitId',
    habit_pauses: 'id, habitId',
    habit_logs: 'id, [habitId+day], day',
    routines: 'id, goalId, deletedAt',
    routine_steps: 'id, routineId',
    routine_runs: 'id, day',
    check_ins: 'id, day',
    journal_entries: 'id, day, conflictOf, deletedAt',
    tags: 'id',
    journal_entry_tags: 'id, entryId, tagId',
    activity: 'id, at, [itemId+at], [goalId+at]',
    badges_earned: 'id',
    notifications: 'id',
    outbox: '++seq, [table+rowId]',
    server_rows: '[table+id]',
    state: 'id',
  })
  // The older app left these out of what it downloaded, so everything is downloaded once more.
  db.version(2)
    .stores({ field_times: '[table+id]' })
    .upgrade((tx) => tx.table('state').update('sync', { rev: 0 }))
  return db
}
