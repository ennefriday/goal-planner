import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { IDBFactory } from 'fake-indexeddb'
import { expect } from 'vitest'
import { type Data, dataOf, openStore } from '../open'
import type { Store } from '../store'
import { type Sync, startSync } from '../sync/engine'
import { type Transport, TransportError } from '../sync/transport'
import { TABLES, type TableName } from '../tables'
import { type Change, fromWire, type WireRow } from '../wire'
import { FakeServer } from './fake-server'

export interface TestServer {
  newUser(): Promise<string>
  transport(user: string): Transport
  /** The user's current rows. */
  rows(user: string, table: TableName): Promise<WireRow[]>
  /** Only the real one: puts this user's part of the database back to how it is now. */
  backup?(user: string): Promise<() => Promise<void>>
  /** From now on the account takes only this many bytes more. */
  leaveRoom(user: string, bytes: number): Promise<void>
}

export function fakeServer(): TestServer {
  const server = new FakeServer()
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))
  const rows = (user: string, table: TableName) =>
    [...server.account(user).rows.values()]
      .filter((stored) => stored.table === table)
      .map((stored) => copy(stored.row))
  return {
    newUser: async () => crypto.randomUUID(),
    rows: async (user, table) => rows(user, table),
    leaveRoom: async (user, bytes) => {
      const account = server.account(user)
      account.limit = account.used + bytes
    },
    transport: (user) => ({
      apply: async (changes) => copy(server.apply(user, copy(changes))),
      pull: async (since, max) => server.pull(user, since, max),
      latestRev: async () => server.account(user).rev,
      room: async () => server.room(user),
      emptyTrash: async () => server.emptyTrash(user),
      read: async (table, fromDay = '') =>
        rows(user, table).filter((row) => !row.purged_at && String(row.day ?? '~') >= fromDay),
      onRemoteChange: () => () => {},
    }),
  }
}

/** One device: its own database, its own clock, and a connection that can be broken in every way. */
export class TestDevice {
  store!: Store
  data!: Data
  sync!: Sync
  online = true
  /** The next this many answers to `apply` or `pull` get lost after the server did its work. */
  loseAnswers = 0
  /** The connection breaks after this many more pages. */
  pagesLeft = Number.POSITIVE_INFINITY
  /** Rows a page may hold. */
  pageSize = 1000
  readonly sent: Change[][] = []
  /** How long each planned sync waits. They only run when a test calls `sync.now()`. */
  readonly planned: number[] = []
  /** Runs while the server works, for changes made in the middle of a sync. */
  during: (() => Promise<unknown>) | undefined

  private indexedDB = new IDBFactory()
  private readonly transport: Transport

  private constructor(
    server: TestServer,
    readonly user: string,
    /** How far this device's clock is ahead, in milliseconds. */
    public ahead: number,
  ) {
    const real = server.transport(user)
    this.transport = {
      ...real,
      latestRev: () => this.connect(real.latestRev),
      room: () => this.connect(real.room),
      emptyTrash: () => this.connect(real.emptyTrash),
      apply: (changes) => {
        this.sent.push(changes)
        return this.connect(() => real.apply(changes))
      },
      pull: (since, max) =>
        this.connect(() => {
          if (this.pagesLeft-- <= 0) throw new TransportError('failed', 'Broken off')
          return real.pull(since, Math.min(max, this.pageSize))
        }),
    }
  }

  static async start(server: TestServer, user: string, ahead = 0): Promise<TestDevice> {
    const device = new TestDevice(server, user, ahead)
    await device.open()
    return device
  }

  private async connect<T>(call: () => Promise<T>): Promise<T> {
    if (!this.online) throw new TransportError('failed', 'Offline')
    const answer = await call()
    await this.during?.()
    if (this.loseAnswers > 0) {
      this.loseAnswers--
      throw new TransportError('failed', 'Answer lost')
    }
    return answer
  }

  private async open(): Promise<void> {
    Object.assign(Dexie.dependencies, { indexedDB: this.indexedDB })
    this.store = await openStore(this.user, {
      now: () => Date.now() + this.ahead,
      timeZone: () => 'Africa/Lagos',
    })
    this.data = dataOf(this.store)
    this.sync = startSync(this.store, this.transport, {
      signals: { isOnline: () => true, onChange: () => () => {} },
      locks: null,
      after: (ms) => {
        this.planned.push(ms)
        return () => {}
      },
    })
  }

  /** The app is killed and opened again. Only what was in the database is left. */
  async restart(): Promise<void> {
    this.sync.stop()
    this.data.close()
    await this.open()
  }

  /** Someone else signs in on this same device. */
  async signInAs(server: TestServer, user: string): Promise<TestDevice> {
    const device = new TestDevice(server, user, this.ahead)
    device.indexedDB = this.indexedDB
    await device.open()
    return device
  }

  /** Syncs, and expects it to work. */
  async settle(): Promise<void> {
    await this.sync.now()
    expect(this.sync.status().failing).toBe(false)
  }

  async rows<T extends TableName>(table: T) {
    return this.store.db.table(table).orderBy('id').toArray()
  }
}

/**
 * Time must pass between two edits for one of them to be the later one. A device knows the server's clock only
 * to within half the time an answer takes, so the gap has to be longer than that, also on a slow machine.
 */
export const moment = () => pause(100)

export const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Every device shows exactly what the server has, and has nothing left to send. */
export async function expectSame(
  server: TestServer,
  user: string,
  devices: TestDevice[],
): Promise<void> {
  for (const table of TABLES) {
    const wanted = (await server.rows(user, table))
      .filter((row) => !row.purged_at)
      .map((row) => fromWire(row))
      .sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))
    for (const device of devices) expect(await device.rows(table), table).toEqual(wanted)
  }
  for (const { store } of devices) {
    expect(await store.db.outbox.toArray()).toEqual([])
    expect(await store.db.server_rows.toArray()).toEqual([])
  }
}

/** Data on one device that never syncs, with a clock the test sets. Everything has been downloaded already. */
export async function offlineData(startsAt: string, timeZone = 'Africa/Lagos') {
  Object.assign(Dexie.dependencies, { indexedDB: new IDBFactory() })
  // With `runs` it moves a little at every look, so things made one after another have an order.
  const clock = { now: startsAt, timeZone, runs: false }
  let looks = 0
  const store = await openStore(crypto.randomUUID(), {
    now: () => Date.parse(clock.now) + (clock.runs ? looks++ : 0),
    timeZone: () => clock.timeZone,
  })
  await store.db.state.update('sync', { complete: true })
  /** What waits in the outbox for a table. */
  const queued = async (table: TableName) =>
    (await store.db.outbox.orderBy('seq').toArray())
      .filter((entry) => entry.table === table)
      .map((entry) => entry.change.fields)
  return { clock, store, data: dataOf(store), queued }
}
