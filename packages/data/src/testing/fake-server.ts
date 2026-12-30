/**
 * The server's rules in memory, for fast tests. The same scenarios run against the real SQL with
 * `pnpm --filter @goalwren/data test:db`, which is what keeps this copy honest.
 */
import type { Incoming } from '../incoming'
import type { ChangeResult, Failure } from '../outbox'
import { type ApplyAnswer, type PullAnswer, TransportError } from '../sync/transport'
import { blank, isTable, type TableName } from '../tables'
import { type Change, cleanText, later, toWire, type WireRow } from '../wire'

const PARENTS: Partial<Record<TableName, Record<string, TableName>>> = {
  plans: { goal_id: 'goals' },
  milestones: { goal_id: 'goals', plan_id: 'plans' },
  tasks: { goal_id: 'goals', plan_id: 'plans', milestone_id: 'milestones' },
  habits: { goal_id: 'goals', plan_id: 'plans', milestone_id: 'milestones', task_id: 'tasks' },
  routines: { goal_id: 'goals' },
  journal_entries: { goal_id: 'goals' },
}
const OWNERS: Partial<Record<TableName, Record<string, TableName>>> = {
  goal_updates: { goal_id: 'goals' },
  goal_progress_days: { goal_id: 'goals' },
  checklist_items: { task_id: 'tasks' },
  habit_schedules: { habit_id: 'habits' },
  habit_times: { habit_id: 'habits' },
  habit_pauses: { habit_id: 'habits' },
  habit_logs: { habit_id: 'habits' },
  routine_steps: { routine_id: 'routines', habit_id: 'habits' },
  routine_runs: { routine_id: 'routines' },
  journal_entry_tags: { entry_id: 'journal_entries', tag_id: 'tags' },
}
const REQUIRED: Partial<Record<TableName, string>> = {
  goals: 'title',
  plans: 'title',
  milestones: 'title',
  tasks: 'title',
  habits: 'name',
  tags: 'name',
}
/** A detail, the column it goes with, and the values it is needed for. */
const DETAILS: [TableName, string, string, string[]][] = [
  ['habits', 'ended_on', 'status', ['ended']],
  ...(['habit_schedules', 'routines'] as const).flatMap(
    (table): [TableName, string, string, string[]][] => [
      [table, 'weekdays', 'type', ['weekdays']],
      [table, 'times_per_period', 'type', ['weekly', 'monthly']],
      [table, 'every_n_days', 'type', ['every_n_days']],
      [table, 'anchor_on', 'type', ['every_n_days']],
    ],
  ),
]
const TEXT = ['title', 'body', 'plain_text']

type Times = Record<string, string>
type Stored = WireRow & { field_times: Times }

class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly field: string | null = null,
  ) {
    super(code)
  }
}

const CHANGE = 140
const sizeOf = (row?: Record<string, unknown>) => {
  if (!row) return 0
  const { user_id, field_times, updated_at, rev, ...rest } = row
  return 100 + JSON.stringify(rest).length
}

class Account {
  rev = 0
  /** Roughly as the database counts. */
  used = 0
  limit = 25_000_000
  /** The "other version" that the last change made. */
  copied = ''
  readonly rows = new Map<string, { table: TableName; row: Stored }>()
  readonly handled = new Map<string, string>()

  get(table: TableName, id: string): Stored | undefined {
    return this.rows.get(`${table}:${id}`)?.row
  }
  put(table: TableName, row: Record<string, unknown>): void {
    const numbered = { ...row, rev: ++this.rev } as Stored
    this.used += sizeOf(numbered) - sizeOf(this.get(table, String(row.id)))
    this.rows.set(`${table}:${row.id}`, { table, row: numbered })
  }
  purge(table: TableName, id: string): void {
    const now = new Date().toISOString()
    this.put(table, { id, purged_at: now, field_times: {} })
  }
}

export class FakeServer {
  private readonly accounts = new Map<string, Account>()

  account(user: string): Account {
    let account = this.accounts.get(user)
    if (!account) {
      account = new Account()
      this.accounts.set(user, account)
      const time = new Date().toISOString()
      const base = { created_at: time, updated_at: time, deleted_at: null, field_times: {} }
      account.put('profiles', { ...toWire(blank('profiles')), ...base, id: user })
    }
    return account
  }

  apply(user: string, changes: Change[]): ApplyAnswer {
    if (JSON.stringify(cleanText(changes)) !== JSON.stringify(changes)) {
      throw new TransportError('refused', 'unsupported Unicode escape sequence')
    }
    // Work on a copy, so a refused batch leaves nothing behind.
    const account = this.account(user)
    const copy = new Account()
    copy.rev = account.rev
    copy.used = account.used
    copy.limit = account.limit
    for (const [key, value] of account.rows) copy.rows.set(key, value)
    for (const [key, value] of account.handled) copy.handled.set(key, value)

    const server_time = new Date().toISOString()
    const results: ChangeResult[] = []
    const failed: Failure[] = []
    const missing: { change: Change; field: string; key: string }[] = []
    for (const change of changes) {
      const key = `${change.table}:${change.row_id}`
      const before = { used: copy.used, row: copy.rows.get(key) }
      copy.copied = ''
      try {
        const status = this.applyOne(copy, change, server_time, (field, table, id) =>
          missing.push({ change, field, key: `${table}:${id}` }),
        )
        const grown = copy.used - before.used
        if (status !== 'repeat') copy.used += CHANGE
        if (copy.used > copy.limit && grown > 100) {
          copy.used = before.used
          if (before.row) copy.rows.set(key, before.row)
          else copy.rows.delete(key)
          throw new Refusal('account_full')
        }
        results.push({ change_id: change.id, status, ...(copy.copied && { copy_id: copy.copied }) })
      } catch (error) {
        if (!(error instanceof Refusal)) throw error
        failed.push({ change_id: change.id, code: error.code, field: error.field })
      }
    }
    for (const { change, field, key } of missing) {
      if (!copy.rows.has(key)) failed.push({ change_id: change.id, code: 'missing_link', field })
    }
    if (failed.length > 0) return { ok: false, server_time, failed }
    this.accounts.set(user, copy)
    return { ok: true, server_time, rev: copy.rev, results }
  }

  private applyOne(
    account: Account,
    change: Change,
    now: string,
    link: (field: string, table: TableName, id: string) => void,
  ): ChangeResult['status'] {
    const { table, row_id: id, fields } = change
    if (!isTable(table)) throw new Refusal('unknown_table')
    const content = JSON.stringify([table, id, fields])
    const seen = account.handled.get(change.id)
    if (seen !== undefined) {
      if (seen !== content) throw new Refusal('change_id_reused')
      return 'repeat'
    }
    account.handled.set(change.id, content)
    const at = change.edited_at < now ? change.edited_at : now

    const old = account.get(table, id)
    if (old?.purged_at) return 'gone'
    const times: Times = { ...old?.field_times }
    const next: Record<string, unknown> = old
      ? { ...old }
      : { ...toWire(blank(table)), id, created_at: at, updated_at: at, deleted_at: null }
    if (typeof fields.priority === 'number' && fields.priority > 3) {
      throw new Refusal('bad_value', 'priority')
    }

    let wrote = false
    let copied = false
    const parents = PARENTS[table] ?? {}
    const owners = OWNERS[table] ?? {}
    const details = DETAILS.filter(([owner]) => owner === table)
    const set = (column: string, value: unknown, time = at) => {
      next[column] = value
      times[column] = time
      wrote = true
    }

    for (const [column, value] of Object.entries(fields)) {
      if (column === 'deleted_at' || column in parents) continue
      if (table === 'journal_entries' && TEXT.includes(column)) continue
      const detail = details.find(([, name]) => name === column)
      const time = [times[column] ?? '', detail ? (times[detail[2]] ?? '') : ''].sort().at(-1) ?? ''
      if (at < time) continue
      const owner = owners[column]
      if (owner && value) {
        const target = account.get(owner, String(value))
        if (target?.purged_at) {
          account.purge(table, id)
          return 'gone'
        }
        if (!target) link(column, owner, String(value))
      }
      if (table === 'check_ins' && column === 'top_task_ids') {
        for (const task of (value as string[] | null) ?? []) link(column, 'tasks', task)
      }
      if (column === 'category_id' && value) link(column, 'categories', String(value))
      set(column, value)
    }
    for (const [, column, by, values] of details) {
      const needed = values.includes(String(next[by]))
      if (needed && next[column] == null) throw new Refusal('missing_field', column)
      if (values.includes(String(fields[by])) && fields[column] == null) {
        throw new Refusal('missing_field', column)
      }
      if (!needed) next[column] = null
    }

    const parentColumns = Object.keys(parents)
    if (parentColumns.some((column) => column in fields)) {
      const given = parentColumns.filter((column) => fields[column])
      if (given.length > 1) throw new Refusal('two_parents')
      if (parentColumns.every((column) => at >= (times[column] ?? ''))) {
        const column = given[0]
        const target = column ? String(fields[column]) : ''
        const type = column ? parents[column] : undefined
        const row = type ? account.get(type, target) : undefined
        if (column && type && !row) link(column, type, target)
        // The real server moves an item up to what is left above. Here it becomes standalone.
        const kept = row?.purged_at ? undefined : column
        for (const name of parentColumns) set(name, name === kept ? target : null)
      }
    }

    const deletedAt = times.deleted_at ?? ''
    if (fields.deleted_at) {
      if (Object.values(old?.field_times ?? {}).every((time) => at >= time)) set('deleted_at', at)
    } else if (old?.deleted_at && at >= deletedAt) set('deleted_at', null)

    if (table === 'journal_entries' && 'body' in fields) {
      const mine = { ...pickText(fields), text_change_id: change.id }
      const theirs = { ...pickText(old ?? {}), text_change_id: old?.text_change_id }
      const textTime = times.body ?? ''
      const same = JSON.stringify(pickText(fields)) === JSON.stringify(pickText(old ?? {}))
      const write = (time: string) => {
        for (const column of TEXT) set(column, fields[column], time)
        next.text_change_id = change.id
      }
      if (!old || same || (change.base ?? null) === (old.text_change_id ?? null)) {
        write(later(at, textTime))
      } else {
        const loser = at >= textTime ? theirs : mine
        if (at >= textTime) write(at)
        copied = true
        const root = String(old.conflict_of ?? id)
        const again = [...account.rows.values()].find(
          ({ row }) =>
            row.conflict_of === root &&
            row.text_change_id === change.base &&
            row.id !== id &&
            !row.deleted_at,
        )
        const copyId = again?.row.id ?? change.id.replace(/^.{8}/, '00000000')
        account.copied = copyId
        account.put(table, {
          ...(again?.row ?? { ...next, conflict_of: root, field_times: {} }),
          ...loser,
          id: copyId,
          updated_at: now,
        })
      }
    }

    const required = REQUIRED[table]
    if (required && !next[required]) throw new Refusal('missing_field')
    if (!wrote) return copied ? 'applied' : 'outdated'
    account.put(table, {
      ...next,
      updated_at: later(at, String(next.updated_at)),
      field_times: times,
    })
    return 'applied'
  }

  room(user: string) {
    const { used, limit } = this.account(user)
    return { used, limit }
  }

  /** What belongs to a purged item goes too. What only stood under it becomes standalone. */
  emptyTrash(user: string): void {
    const account = this.account(user)
    for (const { table, row } of [...account.rows.values()]) {
      if (!row.deleted_at || row.purged_at || table === 'categories') continue
      account.purge(table, row.id)
      for (const { table: other, row: child } of [...account.rows.values()]) {
        const linkedBy = (links: Record<string, TableName> = {}) =>
          Object.keys(links).find((column) => links[column] === table && child[column] === row.id)
        const parent = linkedBy(PARENTS[other])
        if (linkedBy(OWNERS[other])) account.purge(other, child.id)
        else if (parent) account.put(other, { ...child, [parent]: null })
      }
    }
  }

  pull(user: string, since: number, max: number): PullAnswer {
    const account = this.account(user)
    const server_time = new Date().toISOString()
    if (since > account.rev) return { rows: [], rev: 0, more: true, reset: true, server_time }
    const newer = [...account.rows.values()]
      .filter(({ row }) => row.rev > since)
      .sort((a, b) => a.row.rev - b.row.rev)
    const rows: Incoming[] = newer.slice(0, max)
    const more = newer.length > max
    const rev = more ? (rows.at(-1)?.row.rev ?? since) : account.rev
    // As the real answer, it is text on the way: nobody shares objects with the server.
    return JSON.parse(JSON.stringify({ rows, rev, more, reset: false, server_time }))
  }
}

const pickText = (row: Record<string, unknown>) =>
  Object.fromEntries(TEXT.map((column) => [column, row[column] ?? null]))
