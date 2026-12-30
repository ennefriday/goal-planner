import { addDays } from '@goalwren/domain'
import { liveQuery } from 'dexie'
import { sendAgain } from '../again'
import { type Database, type Entry, NEW_STATE, type SyncState } from '../db'
import { type Incoming, saveIncoming } from '../incoming'
import { confirm, discardRefused, type Failure, reject, retryFailed, takeBatch } from '../outbox'
import type { Store } from '../store'
import { nameOf, type TableName } from '../tables'
import type { Change } from '../wire'
import { FULL, roomFor } from './room'
import { type PullAnswer, type Room, type Transport, TransportError } from './transport'

const SECOND = 1000
const MINUTE = 60 * SECOND
const AFTER_CHANGE = SECOND
const REGULARLY = 5 * MINUTE
const RETRY_AFTER = [2, 5, 15, 60, 300].map((seconds) => seconds * SECOND)
const MAX_CHANGES = 500
const MAX_ROWS = 1000
/** A call that hangs this long has failed. If it did arrive, sending it again does no harm. */
const GIVE_UP_AFTER = MINUTE
/** After this long, repeats may no longer be recognised, so everything is downloaded again. */
const AWAY_TOO_LONG = 180 * 24 * 60 * MINUTE

/** What Today needs, downloaded first on a new device. Logs go back far enough for this month's count. */
const TODAY_TABLES: TableName[] = [
  'profiles',
  'categories',
  'goals',
  'plans',
  'milestones',
  'tasks',
  'checklist_items',
  'habits',
  'habit_schedules',
  'habit_times',
  'habit_pauses',
  'routines',
  'routine_steps',
]
const TODAY_DATED: TableName[] = ['habit_logs', 'check_ins', 'routine_runs']
const RECENT_DAYS = 35
const TODAY_PARTS = TODAY_TABLES.length + TODAY_DATED.length

export interface SyncProblem {
  table: TableName
  rowId: string
  /** The codes are in supabase/README.md. */
  code: string
  field: string | null
  /** The item's name, or that of the item it belongs to. */
  name: string | null
  /** The server never got this row, so discarding the change removes it. */
  isNew: boolean
}

export interface SyncStatus {
  /** `signed_out`: the user has to sign in again. Nothing is lost. */
  phase: 'idle' | 'syncing' | 'offline' | 'signed_out' | 'account_gone'
  /** Did the last try fail? It is tried again by itself. */
  failing: boolean
  /** Changes on this device that the server doesn't have yet, without the ones in `problems`. */
  waiting: number
  /** Some of those wait because the account is full. They go by themselves once there is room. */
  full: boolean
  /** How full the account was when the server was last asked. Null before that. */
  room: Room | null
  /** Changes the server refused. They stay on this device until `retry` works. */
  problems: SyncProblem[]
  lastSyncAt: string | null
  /**
   * Set while a new device downloads for the first time. How far it is with what Today needs, and once that is
   * here, how far with everything.
   */
  download: { todayReady: boolean; done: number; total: number } | null
}

interface Signals {
  isOnline(): boolean
  /** Calls back when the connection comes or goes, or the app comes to the front. Returns a function that stops. */
  onChange(callback: () => void): () => void
}

export interface SyncOptions {
  signals?: Signals
  /** Keeps two tabs from syncing at once. Null where there is only ever one. */
  locks?: Pick<LockManager, 'request'> | null
  /** Runs something later. Returns a function that cancels it. */
  after?: (ms: number, run: () => void) => () => void
  random?: () => number
}

export interface Sync {
  status(): SyncStatus
  /** Calls back whenever `status` changes. Returns a function that stops. */
  subscribe(callback: () => void): () => void
  /** Hands over what the server has just taken from this device, after each sync. Returns a function that stops. */
  onSent(callback: (changes: readonly Change[]) => void): () => void
  /** Syncs now, also if the device thinks it is offline. Resolves when done, whether or not it worked. */
  now(): Promise<void>
  /** Sends the refused changes again. */
  retry(): Promise<void>
  /** Gives up the refused changes of one row. See `discardRefused`. */
  discard(table: TableName, rowId: string): Promise<void>
  /**
   * Removes everything in the trash for good, on every device. False when the server couldn't be reached. Then the
   * trash is as it was, or empties with a later sync.
   */
  emptyTrash(): Promise<boolean>
  /**
   * Clears this account from the device. With unsent changes it does nothing and says how many there are,
   * unless `discard` is set.
   */
  signOut(options?: { discard?: boolean }): Promise<{ signedOut: boolean; unsent: number }>
  stop(): void
}

class Stopped extends Error {}

export function startSync(store: Store, transport: Transport, options: SyncOptions = {}): Sync {
  const { db, device } = store
  const {
    signals = browserSignals,
    locks = globalThis.navigator?.locks,
    after = afterTimeout,
    random = Math.random,
  } = options

  let stopped = false
  let running: Promise<void> | null = null
  let failures = 0
  let cancelTimer = () => {}
  let waitingFor = Number.POSITIVE_INFINITY
  /** Something happened while a sync was running that it may have missed. */
  let again = false
  /** The changes the running sync has looked at, and the last change number heard of. */
  let looked = new Set<string>()
  let heard = 0
  /** Changes that a sync has been planned for. */
  const planned = new Set<string>()
  let total = 0
  /** How many of the tables that Today needs are here. */
  let tables = 0
  let status: SyncStatus = {
    phase: signals.isOnline() ? 'idle' : 'offline',
    failing: false,
    waiting: 0,
    full: false,
    room: null,
    problems: [],
    lastSyncAt: null,
    download: null,
  }
  const listeners = new Set<() => void>()
  let sent: Change[] = []
  const sentListeners = new Set<(changes: readonly Change[]) => void>()
  /** Nobody waits for what they do with it. */
  const handOver = () => {
    const changes = sent
    sent = []
    if (stopped || changes.length === 0) return
    for (const listener of sentListeners) listener(changes)
  }
  const show = (changes: Partial<SyncStatus>) => {
    if (stopped) return
    status = { ...status, ...changes }
    for (const listener of listeners) listener()
  }

  /** Waits for the server. If this engine was stopped meanwhile, nothing may be written any more. */
  const reach = async <T>(call: Promise<T>): Promise<T> => {
    let giveUp = () => {}
    const tooLate = new Promise<never>((_, fail) => {
      giveUp = afterTimeout(GIVE_UP_AFTER, () =>
        fail(new TransportError('failed', 'The server took too long')),
      )
    })
    const answer = await Promise.race([call, tooLate]).finally(giveUp)
    if (stopped) throw new Stopped()
    return answer
  }

  const state = async () => (await db.state.get('sync')) ?? NEW_STATE

  const room = roomFor(db, device.now, () =>
    reach(transport.room()).catch((error) => {
      if (error instanceof Stopped) throw error
      return null
    }),
  )

  /** Learns how far the device's clock is off, from an answer and when it was asked for. */
  const compareClocks = (askedAt: number, serverTime: string) => {
    const now = device.now()
    const offset = Math.round(Date.parse(serverTime) - (askedAt + now) / 2)
    return { offset, measuredAt: now }
  }

  /** Was the server put back from a backup since this device last heard of it? Then it needs what it lost. */
  const isRestored = async (answer: PullAnswer) => {
    const known = (await state()).restoredAt ?? null
    const restores = answer.restores ?? []
    const restoredAt = lastOf(answer)
    const isNews = restoredAt !== known
    if (!isNews && !answer.reset) return false
    // Otherwise it is behind without saying since when, or it was put back to before a restore this device has been
    // through. Then it may lack anything.
    const isSameLine = isNews && (known === null || restores.includes(known))
    await sendAgain(db, { restoredAt, rev: (isSameLine && answer.restored_rev) || 0 })
    return true
  }

  const push = async () => {
    let limit = MAX_CHANGES
    for (;;) {
      looked = new Set(sendable(await db.outbox.toArray()))
      if (looked.size === 0) return
      let { rev, offset, measuredAt, restoredAt } = await state()
      const isLongAgo = Math.abs(device.now() - measuredAt) > REGULARLY
      if (offset === null || isLongAgo || restoredAt === undefined) {
        // The clock may have changed since. Check it first, so no edit goes out with a wrong time. The server may have
        // been put back as well, and then it wouldn't know what these changes are about.
        const askedAt = device.now()
        const answer = await reach(transport.pull(rev, 1))
        const clock = compareClocks(askedAt, answer.server_time)
        await db.state.update('sync', clock)
        offset = clock.offset
        if (await isRestored(answer)) continue
        restoredAt = lastOf(answer)
        await db.state.update('sync', { restoredAt })
      }

      const batch = await takeBatch(db, limit, { serverNow: device.now() + offset, offset })
      if (batch.changes.length === 0) return
      const askedAt = device.now()
      try {
        const restored = restoredAt ?? null
        const answer = await reach(
          transport.apply(batch.changes.map((change) => ({ ...change, restored }))),
        )
        await db.state.update('sync', compareClocks(askedAt, answer.server_time))
        if (!answer.ok && answer.failed.some(({ code }) => code === 'restored')) {
          if (await isRestored(await reach(transport.pull(rev, 1)))) continue
        }
        const settled = answer.ok
          ? await confirm(db, answer.results, answer.rev)
          : await reject(db, answer.failed, batch.fresh)
        if (!answer.ok && answer.failed.some(({ code }) => code === FULL)) await room.refused()
        // Without this, an answer that names none of our changes would be asked for again and again.
        if (settled === 0) throw new Error('The answer does not match what was sent')
        if (answer.ok) sent.push(...batch.changes.filter(({ again }) => !again))
      } catch (error) {
        if (!(error instanceof TransportError) || error.problem !== 'refused') throw error
        // Something in the batch can't even be read. Halve it until that one change is alone.
        if (batch.changes.length > 1) limit = Math.ceil(batch.changes.length / 2)
        else {
          const only = batch.changes.map(
            ({ id }): Failure => ({ change_id: id, code: 'refused', field: null }),
          )
          await reject(db, only, batch.fresh)
          limit = MAX_CHANGES
        }
      }
    }
  }

  const readToday = async () => {
    const fromDay = addDays(await store.today(), -RECENT_DAYS)
    tables = 0
    const read = async (table: TableName, from?: string): Promise<Incoming[]> => {
      const rows = await transport.read(table, from)
      tables++
      show({ download: { todayReady: false, done: tables, total: TODAY_PARTS } })
      return rows.map((row) => ({ table, row }))
    }
    const parts = await reach(
      Promise.all([
        ...TODAY_TABLES.map((table) => read(table)),
        ...TODAY_DATED.map((table) => read(table, fromDay)),
      ]),
    )
    await saveIncoming(db, parts.flat(), { todayReady: true })
  }

  /** Returns false when there is something to send first, because the server turned out to be a restored one. */
  const pull = async (): Promise<boolean> => {
    const { lastSyncAt, complete, todayReady, rev } = await state()
    if (lastSyncAt && device.now() - Date.parse(lastSyncAt) > AWAY_TOO_LONG) {
      // Forgets the date too. If this is cut off, the next sync goes on instead of starting over again.
      await db.state.update('sync', { rev: 0, lastSyncAt: null })
    }
    if (!complete) {
      total = await reach(transport.latestRev())
      show({ download: downloadOf({ complete, todayReady, rev }) })
      // A new account has nothing yet. Its first pull makes the profile and life areas.
      if (!todayReady && total > 0) await readToday()
    }
    for (;;) {
      const before = await state()
      const askedAt = device.now()
      const answer = await reach(transport.pull(before.rev, MAX_ROWS))
      if (await isRestored(answer)) return false
      await saveIncoming(db, answer.rows, {
        rev: answer.rev,
        restoredAt: lastOf(answer),
        ...compareClocks(askedAt, answer.server_time),
        ...(!answer.more && {
          complete: true,
          todayReady: true,
          lastSyncAt: new Date(device.now()).toISOString(),
        }),
      })
      if (!answer.more) return true
    }
  }

  const downloadOf = ({
    complete,
    todayReady,
    rev,
  }: Pick<SyncState, 'complete' | 'todayReady' | 'rev'>): SyncStatus['download'] => {
    if (complete) return null
    if (!todayReady) return { todayReady, done: tables, total: TODAY_PARTS }
    return { todayReady, done: rev, total }
  }

  /** What is waiting and how far we are. Read from the database, so it also follows what other tabs do. */
  const readProgress = async () => {
    const entries = await db.outbox.orderBy('seq').toArray()
    const problems: SyncProblem[] = []
    for (const { table, rowId, isNew, failed } of entries.filter(isUsers)) {
      if (failed && failed.code !== FULL)
        problems.push({ table, rowId, isNew, name: await findName(db, table, rowId), ...failed })
    }
    return { entries, problems, state: await state() }
  }
  const showProgress = ({ entries, problems, state }: Awaited<ReturnType<typeof readProgress>>) => {
    const waiting = entries.filter(isUsers).length - problems.length
    const unplanned = sendable(entries.filter(isUsers)).filter((id) => !planned.has(id))
    for (const id of unplanned) planned.add(id)
    const full = entries.some((entry) => isUsers(entry) && entry.failed?.code === FULL)
    const { lastSyncAt, complete, todayReady, rev, room = null } = state
    const download = downloadOf({ complete, todayReady, rev })
    show({ waiting, full, room, problems, lastSyncAt, download })
    if (unplanned.length > 0 && !running) soon()
  }

  const run = async () => {
    again = false
    const wasOnline = signals.isOnline()
    show({ phase: 'syncing' })
    try {
      await room.tryAgain()
      do await push()
      while (!(await pull()))
      again ||= await room.check()
      failures = 0
      const progress = await readProgress()
      showProgress(progress)
      const missed = sendable(progress.entries.filter(isUsers)).some((id) => !looked.has(id))
      again ||= missed || heard > progress.state.rev
      // A sync that works proves there is a connection, whatever the device says, unless it went meanwhile.
      const lost = wasOnline && !signals.isOnline()
      show({ phase: lost ? 'offline' : 'idle', failing: false })
      schedule(again ? AFTER_CHANGE : REGULARLY)
    } catch (error) {
      if (stopped || error instanceof Stopped) return
      failures++
      await readProgress().then(showProgress, () => {})
      const problem = error instanceof TransportError ? error.problem : 'failed'
      if (!(error instanceof TransportError)) console.error('Sync', error)
      const known = problem === 'signed_out' || problem === 'account_gone' ? problem : null
      show({ phase: known ?? (signals.isOnline() ? 'idle' : 'offline'), failing: true })
      const wait = RETRY_AFTER[Math.min(failures, RETRY_AFTER.length) - 1] ?? REGULARLY
      // A little random, so many devices don't all come back in the same second.
      schedule(wait * (0.8 + 0.4 * random()))
    }
  }

  /** One sync at a time, here and across tabs. */
  const syncOnce = (): Promise<void> => {
    cancelTimer()
    waitingFor = Number.POSITIVE_INFINITY
    running ??= (async () => {
      if (!locks) return run()
      await locks.request(`${db.name}-sync`, { ifAvailable: true }, async (lock) => {
        if (lock) await run()
        else schedule(RETRY_AFTER[0] ?? SECOND) // another tab is at it
      })
    })().finally(() => {
      running = null
      handOver()
    })
    return running
  }

  const schedule = (ms: number) => {
    cancelTimer()
    if (stopped) return
    waitingFor = ms
    cancelTimer = after(ms, () => {
      if (signals.isOnline()) return void syncOnce()
      show({ phase: 'offline' })
      schedule(REGULARLY)
    })
  }

  /** After a change here or elsewhere. While syncs fail, only their own waiting time counts. */
  const soon = () => {
    if (failures === 0 && waitingFor > AFTER_CHANGE) schedule(AFTER_CHANGE)
  }

  const watching = liveQuery(readProgress).subscribe({
    next: showProgress,
    error: (error) => {
      if (!stopped) console.error('Sync', error)
    },
  })

  const stopSignals = signals.onChange(() => {
    if (!signals.isOnline()) return show({ phase: 'offline' })
    failures = 0
    if (running) again = true
    else schedule(0)
  })
  const stopListening = transport.onRemoteChange(async (rev) => {
    if (stopped) return
    if (running) {
      heard = Math.max(heard, rev ?? 0)
      again ||= rev === undefined
    } else if (rev === undefined || rev > (await state()).rev) soon()
  })
  schedule(0)

  const stop = () => {
    stopped = true
    cancelTimer()
    watching.unsubscribe()
    stopSignals()
    stopListening()
    listeners.clear()
    sentListeners.clear()
  }

  return {
    status: () => status,
    subscribe: (callback) => {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },
    onSent: (callback) => {
      sentListeners.add(callback)
      return () => sentListeners.delete(callback)
    },
    now: async () => {
      await running
      await syncOnce()
    },
    retry: async () => {
      await retryFailed(db)
      await running
      await syncOnce()
    },
    discard: async (table, rowId) => {
      await discardRefused(db, table, rowId)
      // The next pull brings the newest copy, if this device had none.
      soon()
    },
    emptyTrash: async () => {
      /** Everything here is there, and the other way round. */
      const syncAll = async () => {
        await running
        await syncOnce()
        return !status.failing && !stopped
      }
      if (!(await syncAll())) return false
      // Something that never fitted may be in the trash as well. It goes to the server now, and then for good.
      const rounds = status.full ? 2 : 1
      for (let round = 0; round < rounds; round++) {
        if (round > 0) await syncAll()
        try {
          await reach(transport.emptyTrash())
          await room.look()
        } catch (error) {
          if (!(error instanceof TransportError || error instanceof Stopped)) throw error
          return false
        }
        await syncAll()
      }
      return true
    },
    signOut: async ({ discard = false } = {}) => {
      const unsent = await clearUnlessUnsent(db, discard)
      if (unsent > 0 && !discard) return { signedOut: false, unsent }
      stop()
      await store.delete()
      return { signedOut: true, unsent }
    },
    stop,
  }
}

/** The server's last restore, or null if there was none. */
const lastOf = ({ restores }: PullAnswer) => restores?.at(-1) ?? null

/** Counts and clears in one step, so a change made in between is never lost unseen. */
export function clearUnlessUnsent(db: Database, discard: boolean): Promise<number> {
  return db.transaction('rw', db.tables, async () => {
    const unsent = await db.outbox.filter(isUsers).count()
    if (unsent === 0 || discard) await Promise.all(db.tables.map((table) => table.clear()))
    return unsent
  })
}

/** Rows without a name of their own are known by the item they belong to. */
const OWNERS: [string, TableName][] = [
  ['habitId', 'habits'],
  ['routineId', 'routines'],
  ['taskId', 'tasks'],
  ['goalId', 'goals'],
  ['entryId', 'journal_entries'],
]

async function findName(db: Database, table: TableName, id: string): Promise<string | null> {
  const row = await db.table(table).get(id)
  if (!row) return null
  const name = nameOf(row)
  if (name) return name
  const owner = OWNERS.find(([column]) => row[column])
  return owner ? nameOf((await db.table(owner[1]).get(row[owner[0]])) ?? {}) : null
}

/**
 * That a device is in use is not the user's work. It goes along with the next sync and asks for none itself, and nobody
 * has to hear that it still waits.
 */
const isUsers = ({ table }: Pick<Entry, 'table'>) => table !== 'devices'

const sendable = (entries: Entry[]) =>
  entries.filter((entry) => !entry.failed).map((entry) => entry.change.id)

const afterTimeout = (ms: number, run: () => void) => {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}

const browserSignals: Signals = {
  isOnline: () => navigator.onLine,
  onChange: (callback) => {
    const visible = () => {
      if (document.visibilityState === 'visible') callback()
    }
    addEventListener('online', callback)
    addEventListener('offline', callback)
    document.addEventListener('visibilitychange', visible)
    return () => {
      removeEventListener('online', callback)
      removeEventListener('offline', callback)
      document.removeEventListener('visibilitychange', visible)
    }
  },
}
