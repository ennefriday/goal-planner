import { type Day, dayOf } from '@goalwren/domain'
import { type Database, NEW_STATE } from './db'
import { LogBook } from './history'
import { fixedId, newId } from './ids'
import { InputError } from './input'
import { enqueue, hasText } from './outbox'
import { blank, type Columns, type Row, type TableName, TOGETHER } from './tables'
import { goalIdOf, PARENTS, type Parented, progressOf } from './tree'
import { later, toWire } from './wire'

/** The device's clock and time zone. */
export interface Device {
  now(): number
  timeZone(): string
}

interface SaveOptions {
  /** Journal text: the `textChangeId` of the text the user was editing. */
  base?: string | null
  /** A change the app makes by itself. It is dated as old as the row, so any edit a person made wins. */
  automatic?: boolean
}

const COUNTED = new Set<TableName>(['goals', 'plans', 'milestones', 'tasks', 'goal_updates'])
const isSame = (a: unknown, b: unknown) =>
  a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b))

export class Store {
  readonly logs: LogBook

  constructor(
    readonly db: Database,
    readonly userId: string,
    readonly device: Device,
  ) {
    this.logs = new LogBook(db)
  }

  /** Set once this tab closes the database itself. */
  private leaving = false

  close(): void {
    this.leaving = true
    this.db.close()
  }

  /** Removes the whole account from this device. */
  async delete(): Promise<void> {
    this.leaving = true
    await this.db.delete()
  }

  /**
   * Calls back when the database is taken away from under this tab: `deleted` by a sign-out in another tab, or
   * `closed` for a newer version of the app or by the browser. Nothing can be read or saved after that.
   *
   * An iPhone also closes it while the app is in the background. Then it is opened again, and nobody notices.
   */
  onLost(callback: (how: 'deleted' | 'closed') => void): void {
    let how: 'deleted' | 'closed' | undefined
    this.db.on('versionchange', (event) => {
      how = event.newVersion === null ? 'deleted' : 'closed'
    })
    this.db.on('close', () => {
      if (this.leaving) return
      if (how) return callback(how)
      // Dexie says it first and closes after that.
      queueMicrotask(() => this.db.open().catch(() => callback('closed')))
    })
  }

  /** The user's own "today": the device's date, or the day before until "My day ends at". */
  today(): Promise<Day> {
    return this.dayOf(this.device.now())
  }

  /** The user's own day at a moment. */
  async dayOf(moment: number | string): Promise<Day> {
    const profile = await this.db.profiles.get(this.userId)
    return dayOf(new Date(moment), this.device.timeZone(), profile?.dayEndsAt ?? 0)
  }

  /** The only way rows change on this device. All of `work` is saved with its outbox entries, or nothing is. */
  write<T>(work: (writer: Writer) => Promise<T>): Promise<T> {
    return this.db.transaction('rw', this.db.tables, async () => {
      const state = (await this.db.state.get('sync')) ?? NEW_STATE
      const writer = new Writer(this, this.device.now(), state.offset, await this.today())
      const result = await work(writer)
      await writer.saveProgress()
      return result
    })
  }
}

export class Writer {
  /** The moment of this edit by the server's clock. Everything saved together shares it. */
  readonly at: string
  readonly db: Database
  private readonly goals = new Set<string>()

  constructor(
    readonly store: Store,
    private readonly clock: number,
    private readonly offset: number | null,
    readonly today: Day,
  ) {
    this.db = store.db
    this.at = new Date(clock + (offset ?? 0)).toISOString()
  }

  /** A row that must exist and not be in the trash. */
  async need<T extends TableName>(table: T, id: string): Promise<Row<T>> {
    const row = (await this.db.table(table).get(id)) as Row<T> | undefined
    if (!row) throw new InputError('This item no longer exists')
    if (row.deletedAt) throw new InputError('This item is in the trash')
    return row
  }

  async create<T extends TableName>(table: T, fields: Partial<Columns<T>>): Promise<string> {
    const id = newId()
    await this.save(table, id, fields)
    return id
  }

  /** Creates or changes a row, and queues what differs. */
  async save<T extends TableName>(
    table: T,
    id: string,
    changes: Partial<Columns<T>> & { deletedAt?: string | null },
    { base, automatic }: SaveOptions = {},
  ): Promise<Row<T>> {
    const before = (await this.db.table(table).get(id)) as Row<T> | undefined
    const old = before ?? {
      id,
      createdAt: this.at,
      updatedAt: this.at,
      deletedAt: null,
      rev: 0,
      ...blank(table),
    }
    const given = Object.entries(changes).filter(([, value]) => value !== undefined)
    const wanted = { ...old, ...Object.fromEntries(given) } as Row<T>
    const columns = new Set(
      (given.map(([key]) => key) as (keyof Row<T>)[]).filter(
        (key) => !before || !isSame(wanted[key], before[key]),
      ),
    )
    if (columns.size === 0) return wanted
    for (const group of (TOGETHER[table] ?? []) as (keyof Row<T>)[][]) {
      if (group.some((key) => columns.has(key))) for (const key of group) columns.add(key)
    }

    const editedAt = automatic ? old.updatedAt : later(this.at, old.updatedAt)
    const row: Row<T> = { ...wanted, updatedAt: editedAt }
    const sentAs = await enqueue(
      this.db,
      {
        id: newId(),
        table,
        row_id: id,
        edited_at: editedAt,
        fields: toWire(Object.fromEntries([...columns].map((key) => [key, row[key]]))),
        base: base ?? undefined,
      },
      before,
      {
        clock: automatic ? Date.parse(editedAt) - (this.offset ?? 0) : this.clock,
        measured: this.offset !== null,
      },
    )
    // Also when only something else changed, but goes out together with a text that still waits.
    if (hasText(sentAs)) Object.assign(row, { textChangeId: sentAs.id })
    await this.db.table(table).put(row)

    if (COUNTED.has(table)) {
      for (const version of [before, row]) {
        const goalId =
          version && (table === 'goals' ? id : await goalIdOf(this.db, version as Parented))
        if (goalId) this.goals.add(goalId)
      }
    }
    return row
  }

  /** Moves a row to the trash. */
  async trash(table: TableName, id: string): Promise<void> {
    await this.save(table, id, { deletedAt: this.at })
  }

  /** Adds a line to the history. It keeps the item's name as it is now. */
  async record(
    itemType: Columns<'activity'>['itemType'],
    item: Parented & { id: string; title?: string | null; name?: string },
    action: string,
  ): Promise<void> {
    await this.create('activity', {
      itemType,
      itemId: item.id,
      goalId: itemType === 'goals' ? item.id : await goalIdOf(this.db, item),
      action,
      detail: { name: item.title ?? item.name ?? null },
      at: this.at,
    })
  }

  /** Something under a goal got done, so a goal that hasn't started is now in progress. */
  async startGoalOf(item: Parented): Promise<void> {
    const goal = await this.db.goals.get((await goalIdOf(this.db, item)) ?? '')
    if (!goal || goal.deletedAt || goal.status !== 'not_started') return
    await this.save('goals', goal.id, { status: 'in_progress' }, { automatic: true })
  }

  /** Keeps today's progress of every goal this edit touched, if it differs from the last kept one. */
  async saveProgress(): Promise<void> {
    for (const goalId of this.goals) {
      const goal = await this.db.goals.get(goalId)
      if (!goal || goal.deletedAt) continue
      const percent = await progressOf(this.db, goal)
      const last = await this.db.goal_progress_days
        .where('[goalId+day]')
        .between([goalId, ''], [goalId, this.today], true, true)
        .last()
      if (percent === null || percent === last?.percent) continue
      const id = fixedId('goal_progress_days', goalId, this.today)
      await this.save('goal_progress_days', id, { goalId, day: this.today, percent })
    }
  }
}

/** The parent columns of a table with one of them set, after checking that the parent is there. */
export async function parentColumns<K extends 'goalId' | 'planId' | 'milestoneId' | 'taskId'>(
  writer: Writer,
  columns: readonly K[],
  parent: { type: keyof typeof PARENTS; id: string } | null,
): Promise<Record<K, string | null>> {
  if (parent) await writer.need(parent.type, parent.id)
  const set = parent && PARENTS[parent.type]
  return Object.fromEntries(
    columns.map((column) => [column, column === set ? parent?.id : null]),
  ) as Record<K, string | null>
}
