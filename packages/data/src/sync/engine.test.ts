import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { forceCloseDatabase, IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dataOf, eraseData, openStore } from '../open'
import type { Store } from '../store'
import { fakeServer } from '../testing/harness'
import { type SyncOptions, type SyncStatus, startSync } from './engine'
import { type Transport, TransportError, type TransportProblem } from './transport'

const SECOND = 1000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE

let store: Store
let transport: Transport
let online: boolean
let changed: () => void
let remote: (rev?: number) => void
/** The one planned sync, and every wait there has been. */
let timer: (() => void) | undefined
let waits: number[]
let clock: number

const start = (options: SyncOptions = {}) =>
  startSync(store, transport, {
    signals: {
      isOnline: () => online,
      onChange: (callback) => {
        changed = callback
        return () => {}
      },
    },
    locks: null,
    random: () => 0.5,
    after: (ms, run) => {
      waits.push(ms)
      timer = run
      return () => {
        if (timer === run) timer = undefined
      }
    },
    ...options,
  })

beforeEach(async () => {
  Object.assign(Dexie.dependencies, { indexedDB: new IDBFactory() })
  clock = 0
  online = true
  waits = []
  timer = undefined
  const server = fakeServer()
  const user = await server.newUser()
  store = await openStore(user, { now: () => Date.now() + clock, timeZone: () => 'UTC' })
  const real = server.transport(user)
  transport = {
    ...real,
    apply: vi.fn(real.apply),
    pull: vi.fn(real.pull),
    onRemoteChange: (callback) => {
      remote = callback
      return () => {}
    },
  }
})

const addTask = (title = 'Task') => store.write((writer) => writer.create('tasks', { title }))
const fail = (problem: TransportProblem) => async () => {
  throw new TransportError(problem, problem)
}

describe('when it syncs', () => {
  it('says offline when the connection goes during a sync that still finishes', async () => {
    const sync = start()
    const pull = transport.pull
    transport.pull = async (since, max) => {
      const answer = await pull(since, max)
      online = false
      changed()
      return answer
    }
    await sync.now()
    expect(sync.status()).toMatchObject({ phase: 'offline', failing: false })
    sync.stop()
  })

  it('at the start, a second after a change, and every five minutes', async () => {
    const sync = start()
    expect(waits).toEqual([0])
    timer?.()
    await expect.poll(() => waits.at(-1)).toBe(5 * MINUTE)
    expect(sync.status()).toMatchObject({ phase: 'idle', failing: false, download: null })
    await addTask()
    await expect.poll(() => waits.at(-1)).toBe(SECOND)
    // More changes don't push it back.
    const planned = waits.length
    await addTask()
    await expect.poll(() => sync.status().waiting).toBe(2)
    expect(waits).toHaveLength(planned)
    sync.stop()
  })

  it('soon after a sync during which something changed', async () => {
    const sync = start()
    await sync.now()
    const { pull } = transport
    transport.pull = async (...args) => {
      await addTask('Too late for this one')
      await expect.poll(() => sync.status().waiting).toBe(1)
      return pull(...args)
    }
    await sync.now()
    expect(waits.at(-1)).toBe(SECOND)
    expect(sync.status().waiting).toBe(1)
    sync.stop()
  })

  it('when another device sent something, but not for its own echo', async () => {
    const sync = start()
    await addTask()
    await sync.now()
    const { rev } = (await store.db.state.get('sync')) ?? { rev: 0 }
    remote(rev)
    await new Promise((done) => setTimeout(done, 20))
    expect(waits.at(-1)).toBe(5 * MINUTE)
    remote(rev + 1)
    await expect.poll(() => waits.at(-1)).toBe(SECOND)
    sync.stop()
  })

  it('does not keep trying because of a change that was set aside', async () => {
    await store.write((writer) => writer.create('tasks', { title: 'Bad', priority: 9 }))
    const sync = start()
    await sync.now()
    expect(sync.status().problems).toHaveLength(1)
    await sync.now()
    expect(waits.at(-1)).toBe(5 * MINUTE)
    sync.stop()
  })

  it('waits longer after each failure, a little at random, and starts over when back online', async () => {
    transport.pull = fail('failed')
    const sync = start()
    waits = []
    for (let n = 0; n < 6; n++) await sync.now()
    expect(waits.map((ms) => ms / SECOND)).toEqual([2, 5, 15, 60, 300, 300])
    expect(sync.status()).toMatchObject({ phase: 'idle', failing: true })
    // A change doesn't cut the wait short.
    await addTask()
    await expect.poll(() => sync.status().waiting).toBe(1)
    expect(waits).toHaveLength(6)

    online = false
    changed()
    expect(sync.status().phase).toBe('offline')
    online = true
    changed()
    expect(waits.at(-1)).toBe(0)
    await sync.now()
    expect(waits.at(-1)).toBe(2 * SECOND)
    sync.stop()

    const early = start({ random: () => 0 })
    await early.now()
    expect(waits.at(-1)).toBe(1.6 * SECOND)
    early.stop()
  })

  it('not while offline, unless the user asks', async () => {
    online = false
    const sync = start()
    timer?.()
    expect(sync.status().phase).toBe('offline')
    expect(transport.pull).not.toHaveBeenCalled()
    await sync.now()
    expect(sync.status()).toMatchObject({ phase: 'idle', failing: false })
    sync.stop()
  })

  it('one at a time, also with another tab', async () => {
    const waiting: (() => void)[] = []
    let taken = false
    const locks = {
      request: async (_: string, __: unknown, run: (lock: object | null) => Promise<void>) => {
        if (taken) return run(null)
        taken = true
        await run({})
        taken = false
      },
    } as unknown as SyncOptions['locks']
    const { pull } = transport
    transport.pull = async (...args) => {
      await new Promise<void>((done) => waiting.push(done))
      return pull(...args)
    }
    const [one, two] = [start({ locks }), start({ locks })]
    const first = one.now()
    await expect.poll(() => waiting.length).toBe(1)
    await two.now()
    expect(waiting).toHaveLength(1)
    expect(waits.at(-1)).toBe(2 * SECOND)
    waiting[0]?.()
    await first
    expect(one.status().failing).toBe(false)
    one.stop()
    two.stop()
  })
})

describe('what it tells', () => {
  it.each(['signed_out', 'account_gone'] as const)(
    '%s, and keeps every change',
    async (problem) => {
      transport.apply = fail(problem)
      const sync = start()
      await addTask()
      await sync.now()
      expect(sync.status()).toMatchObject({ phase: problem, failing: true, waiting: 1 })
      sync.stop()
    },
  )

  it('an answer that makes no sense is a failure, not an endless loop', async () => {
    transport.apply = async () => ({ ok: false, server_time: new Date().toISOString(), failed: [] })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sync = start()
    await addTask()
    await sync.now()
    expect(sync.status()).toMatchObject({ failing: true, waiting: 1 })
    expect(errors).toHaveBeenCalledOnce()
    errors.mockRestore()
    sync.stop()
  })
})

describe('the first download', () => {
  it('counts what Today needs, and then everything', async () => {
    const task = await addTask()
    const first = start()
    await first.now()
    first.stop()
    const { userId } = store
    Object.assign(Dexie.dependencies, { indexedDB: new IDBFactory() })
    store = await openStore(userId, { now: Date.now, timeZone: () => 'UTC' })
    expect(await dataOf(store).todayReady()).toBe(false)

    const seen: NonNullable<SyncStatus['download']>[] = []
    const sync = start()
    sync.subscribe(() => {
      const { download } = sync.status()
      if (download) seen.push(download)
    })
    await sync.now()
    const before = seen.filter(({ todayReady }) => !todayReady)
    expect(before.at(-1)).toMatchObject({ done: before.at(-1)?.total })
    expect(before.map(({ done }) => done)).toEqual(
      before.map(({ done }) => done).toSorted((a, b) => a - b),
    )
    expect(await dataOf(store).todayReady()).toBe(true)
    expect(await store.db.tasks.get(task)).toBeDefined()
    expect(sync.status().download).toBeNull()
    sync.stop()
  })
})

describe('clocks', () => {
  it('checks the clock before sending only when the last check is old', async () => {
    const sync = start()
    await sync.now()
    await addTask()
    await sync.now()
    expect(transport.pull).toHaveBeenCalledTimes(2)
    clock = 2 * DAY
    await addTask()
    await sync.now()
    expect(transport.pull).toHaveBeenCalledTimes(4)
    const [change] = vi.mocked(transport.apply).mock.lastCall?.[0] ?? []
    expect(Math.abs(Date.parse(change?.edited_at ?? '') - Date.now())).toBeLessThan(5 * SECOND)
    sync.stop()
  })
})

describe('starting over', () => {
  it('a device away for over 180 days sends its changes, then downloads everything', async () => {
    const sync = start()
    await sync.now()
    await addTask()
    clock = 181 * DAY
    vi.mocked(transport.pull).mockClear()
    await sync.now()
    expect(transport.apply).toHaveBeenCalledOnce()
    // The first call only compares clocks.
    expect(vi.mocked(transport.pull).mock.calls[1]?.[0]).toBe(0)
    expect((await store.db.state.get('sync'))?.rev).toBeGreaterThan(0)
    sync.stop()
  })

  it('after a restored backup it downloads again, and deletes nothing', async () => {
    const sync = start()
    const task = await addTask()
    await sync.now()
    await store.db.state.update('sync', { rev: 999 })
    vi.mocked(transport.pull).mockClear()
    await sync.now()
    expect(vi.mocked(transport.pull).mock.calls.map(([since]) => since)).toEqual([999, 0])
    expect(sync.status()).toMatchObject({ failing: false, download: null })
    expect(await store.db.tasks.get(task)).toBeDefined()
    expect((await store.db.state.get('sync'))?.rev).toBeLessThan(999)
    sync.stop()
  })
})

describe('signing out', () => {
  it('leaves nothing on the device, and a late answer brings nothing back', async () => {
    const sync = start()
    await addTask()
    await sync.now()
    let answer = () => {}
    const { pull } = transport
    transport.pull = async (...args) => {
      await new Promise<void>((done) => {
        answer = done
      })
      return pull(...args)
    }
    const late = sync.now()
    await addTask('Unsent')
    expect(await sync.signOut({ discard: true })).toEqual({ signedOut: true, unsent: 1 })
    answer()
    await late
    expect(await Dexie.exists(store.db.name)).toBe(false)
    await expect(addTask()).rejects.toThrow()
  })
})

describe('another tab', () => {
  const lost = () => {
    const how = vi.fn()
    store.onLost(how)
    return how
  }

  it('hears that the user signed out elsewhere', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const other = await openStore(store.userId, store.device)
    const [here, there] = [lost(), vi.fn()]
    other.onLost(there)
    await other.delete()
    expect(here.mock.calls).toEqual([['deleted']])
    expect(there).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('hears that a newer version of the app wants to change the database', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const here = lost()
    const newer = new Dexie(store.db.name)
    newer.version(99).stores({ state: 'id' })
    await newer.open()
    expect(here.mock.calls).toEqual([['closed']])
    newer.close()
    warn.mockRestore()
  })

  it('hears nothing when an iPhone closes the database behind it, and goes on', async () => {
    const here = lost()
    const old = store.db.backendDB()
    forceCloseDatabase(old as never)
    await vi.waitFor(() => expect(store.db.isOpen() && store.db.backendDB() !== old).toBe(true))
    await addTask('After the pause')
    expect((await store.db.tasks.toArray()).map(({ title }) => title)).toContain('After the pause')
    expect(here).not.toHaveBeenCalled()
  })

  it('hears of it when the database can’t be opened again', async () => {
    const here = lost()
    vi.spyOn(store.db, 'open').mockRejectedValue(
      new Error('Connection to Indexed Database server lost'),
    )
    forceCloseDatabase(store.db.backendDB() as never)
    await vi.waitFor(() => expect(here.mock.calls).toEqual([['closed']]))
  })

  it('hears nothing when it closes by itself', () => {
    const here = lost()
    store.close()
    expect(here).not.toHaveBeenCalled()
  })
})

describe('handing over what was sent', () => {
  it('happens after the sync, once, and also when only the download failed', async () => {
    const sync = start()
    const heard: unknown[] = []
    const stop = sync.onSent((changes) => heard.push(changes.map(({ fields }) => fields.title)))
    await addTask('One')
    await addTask('Two')
    const { pull } = transport
    transport.pull = async (since, max) => {
      expect(heard).toEqual([])
      return pull(since, max)
    }
    await sync.now()
    expect(heard).toEqual([['One', 'Two']])
    await sync.now()
    expect(heard).toHaveLength(1)

    await addTask('Three')
    transport.pull = fail('failed')
    await sync.now()
    expect(heard).toEqual([['One', 'Two'], ['Three']])
    transport.pull = pull
    stop()
    await addTask('Four')
    await sync.now()
    expect(heard).toHaveLength(2)
  })

  it('says nothing of what the server refused', async () => {
    const sync = start()
    const heard = vi.fn()
    sync.onSent(heard)
    await store.write((writer) => writer.create('tasks', { title: '' }))
    await sync.now()
    expect(sync.status().problems).toHaveLength(1)
    expect(heard).not.toHaveBeenCalled()
  })
})

it('sends which device this is along with the next sync, and never counts it as a change', async () => {
  const sync = start()
  await sync.now()
  waits.length = 0
  await dataOf(store).devices.seen(crypto.randomUUID(), 'web', '0.1.0')
  await new Promise((done) => setTimeout(done, 50))
  expect(waits).toEqual([])
  await sync.now()
  expect(await store.db.outbox.count()).toBe(0)

  await dataOf(store).devices.seen(crypto.randomUUID(), 'web', '0.1.0')
  transport.apply = fail('failed')
  await sync.now()
  expect(sync.status()).toMatchObject({ waiting: 0, problems: [], failing: true })
  expect(await sync.signOut()).toEqual({ signedOut: true, unsent: 0 })
})

it('clears an account whose sign-out was cut short, but never what only this device has', async () => {
  const name = store.db.name
  await addTask()
  store.close()
  expect(await eraseData(store.userId)).toBe(false)
  store = await openStore(store.userId, store.device)
  expect(await store.db.outbox.count()).toBe(1)
  store.close()
  expect(await eraseData(store.userId, { discard: true })).toBe(true)
  expect(await Dexie.exists(name)).toBe(false)
  // Nothing is left, so doing it once more changes nothing.
  expect(await eraseData(store.userId)).toBe(true)
  expect(await Dexie.exists(name)).toBe(false)
})

it('looks again when the app came to the front during a sync', async () => {
  const sync = start()
  const { pull } = transport
  transport.pull = async (since, max) => {
    const answer = await pull(since, max)
    changed()
    return answer
  }
  await sync.now()
  expect(waits.at(-1)).toBe(SECOND)
})

describe('how full the account is', () => {
  const room = { used: 10_000_000, limit: 25_000_000 }

  it('is asked at every sync while it is nearly full', async () => {
    transport.room = vi.fn(async () => ({ ...room, used: 20_000_000 }))
    const sync = start()
    await sync.now()
    await sync.now()
    expect(transport.room).toHaveBeenCalledTimes(2)
  })

  it('is asked at the first sync and then once an hour, and is still known after a restart', async () => {
    transport.room = vi.fn(async () => room)
    const sync = start()
    expect(sync.status()).toMatchObject({ room: null, full: false })
    await sync.now()
    await addTask()
    await sync.now()
    await vi.waitFor(() => expect(sync.status().room).toMatchObject(room))
    expect(transport.room).toHaveBeenCalledTimes(1)
    clock += 61 * MINUTE
    await sync.now()
    expect(transport.room).toHaveBeenCalledTimes(2)
    sync.stop()
    const again = start()
    await vi.waitFor(() => expect(again.status().room).toMatchObject(room))
  })

  it('may stay unknown without harm, as with a server that can’t say yet', async () => {
    transport.room = fail('failed')
    const sync = start()
    await addTask()
    await sync.now()
    expect(sync.status()).toMatchObject({ failing: false, waiting: 0, room: null })
    expect(waits.at(-1)).toBe(5 * MINUTE)
  })

  it('tries again soon when something else made room in the same sync', async () => {
    const left = [1000, 5000]
    transport.room = async () => ({ used: 0, limit: left.shift() ?? 5000 })
    const { apply } = transport
    transport.apply = async (changes) => ({
      ok: false,
      server_time: new Date().toISOString(),
      failed: changes.map(({ id }) => ({ change_id: id, code: 'account_full', field: null })),
    })
    const sync = start()
    await addTask()
    await sync.now()
    expect(sync.status()).toMatchObject({ full: true, waiting: 1, problems: [], failing: false })
    expect(waits.at(-1)).toBe(SECOND)
    transport.apply = apply
    await sync.now()
    expect(sync.status()).toMatchObject({ full: false, waiting: 0 })
  })
})
