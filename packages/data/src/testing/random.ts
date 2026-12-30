/** Random work on several devices with a bad connection. In the end nobody may have lost or doubled anything. */
import { addDays } from '@goalwren/domain'
import { expect } from 'vitest'
import { InputError } from '../input'
import { expectSame, pause, TestDevice, type TestServer } from './harness'

/** Always the same numbers for one seed (mulberry32). */
function randomFrom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    chance: (share: number) => next() < share,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
  }
}

const words = (text: string) => ({
  title: null,
  body: { type: 'doc', text },
  plainText: text,
})

/** Rules of the app, such as "This habit is paused", may well say no to random work. */
function allowRefusal(error: unknown) {
  if (!(error instanceof InputError)) throw error
}

/** Clocks are compared by asking, so they agree within a few milliseconds and not better. */
const CLOCK_ERROR = 25

export async function randomRun(server: TestServer, seed: number, steps: number): Promise<void> {
  const { chance, pick } = randomFrom(seed)
  const user = await server.newUser()
  const devices = [
    await TestDevice.start(server, user),
    await TestDevice.start(server, user, pick([0, 3_600_000, 86_400_000])),
    await TestDevice.start(server, user, pick([0, -3_600_000, -86_400_000])),
  ]
  for (const device of devices) await device.settle()

  let count = 0
  const label = (kind: string) => `${kind} ${++count}`
  /** Every edit of a task's own fields: which value should win is known from the times alone. */
  const edits: { id: string; field: string; value: unknown; at: number; device: number }[] = []
  const created = new Set<string>()
  /** Every journal text that no later text was written over. */
  const texts = new Set<string>()

  const edit = async (device: TestDevice, id: string, field: 'title' | 'notes' | 'priority') => {
    const value = field === 'priority' ? pick([1, 2, 3]) : label(field)
    // Choosing the value it already has is no edit.
    if ((await device.store.db.tasks.get(id))?.[field] === value) return
    await device.data.tasks.update(id, { [field]: value })
    const row = await device.store.db.tasks.get(id)
    edits.push({
      id,
      field,
      value,
      at: Date.parse(row?.updatedAt ?? ''),
      device: devices.indexOf(device),
    })
  }

  const act = async (device: TestDevice) => {
    const { data } = device
    const taskIds = (await data.tasks.list()).map(({ task }) => task.id)
    const habits = (await data.habits.list()).map(({ habit }) => habit)
    const goals = (await data.goals.list()).map(({ goal }) => goal)
    const entries = (await data.journal.days()).days.flatMap((day) => day.entries)
    const id = pick(taskIds)
    const habit = pick(habits)
    const goal = pick(goals)
    const entry = pick(entries)?.entry
    const work: (() => Promise<unknown>)[] = [
      async () => {
        const parent = goal && chance(0.5) ? ({ type: 'goals', id: goal.id } as const) : null
        created.add(await data.tasks.create({ title: label('task'), parent }))
      },
      () => data.goals.create({ title: label('goal') }),
      () => data.habits.create({ name: label('habit'), schedule: { type: 'daily' } }),
      async () => {
        const text = label('text')
        await data.journal.create(words(text))
        texts.add(text)
      },
    ]
    if (id) {
      work.push(
        () => edit(device, id, 'title'),
        () => edit(device, id, 'notes'),
        () => edit(device, id, 'priority'),
        () => data.tasks.complete(id),
        () => data.tasks.reopen(id),
        () => data.tasks.addChecklistItem(id, { title: label('item') }),
        () =>
          data.tasks.update(id, {
            parent: goal && chance(0.7) ? { type: 'goals', id: goal.id } : null,
          }),
      )
      if (chance(0.3)) work.push(() => data.tasks.trash(id))
    }
    if (habit) {
      const { status } = habit
      work.push(
        () => (status === 'active' ? data.habits.tick(habit.id) : data.habits.resume(habit.id)),
        () => (status === 'active' ? data.habits.untick(habit.id) : data.habits.reopen(habit.id)),
        () => (status === 'active' ? data.habits.pause(habit.id) : data.habits.end(habit.id)),
        async () => data.habits.pause(habit.id, addDays(await data.today(), 2)),
        () =>
          data.habits.changeSchedule(habit.id, {
            schedule: pick([
              { type: 'daily' },
              { type: 'weekly', timesPerPeriod: 2 },
              { type: 'weekdays', weekdays: [1, 2] },
              { type: 'every_n_days', everyNDays: 3 },
            ] as const) as { type: 'daily' },
          }),
      )
    }
    if (goal && chance(0.3)) work.push(() => data.goals.trash(goal.id))
    const [trashed] = await data.trash.list()
    if (trashed) work.push(() => data.trash.restore(trashed.table, trashed.id))
    if (entry) {
      const save = async () => {
        const text = label('text')
        await data.journal.saveText(entry.id, words(text), entry.textChangeId)
        texts.delete(entry.plainText ?? '')
        texts.add(text)
      }
      work.push(save, save, () => data.journal.update(entry.id, { mood: pick([1, 2, 3, 4, 5]) }))
    }
    await pick(work)()
  }

  const syncBadly = async (device: TestDevice) => {
    device.online = chance(0.85)
    device.loseAnswers = chance(0.2) ? 1 : 0
    device.pageSize = pick([3, 20, 1000])
    device.pagesLeft = chance(0.2) ? pick([0, 1, 2]) : Number.POSITIVE_INFINITY
    // Now and then something changes while the server is answering.
    device.during = chance(0.3)
      ? async () => {
          device.during = undefined
          await act(device).catch(allowRefusal)
        }
      : undefined
    await device.sync.now()
    device.during = undefined
    if (chance(0.15)) await device.restart()
  }

  const backups = [await server.backup?.(user)]
  for (let step = 0; step < steps; step++) {
    const device = pick(devices)
    // Now and then the server is lost and put back to an earlier state.
    if (chance(0.03)) backups.push(await server.backup?.(user))
    if (chance(0.03)) await pick(backups)?.()
    // Now and then the account is full, or has room again.
    if (chance(0.05)) await server.leaveRoom(user, pick([0, 600, 1_000_000]))
    try {
      if (chance(0.3)) await syncBadly(device)
      else await act(device)
    } catch (error) {
      allowRefusal(error)
    }
    await pause(3) // no more, there are many steps: CLOCK_ERROR allows for edits this close
  }

  for (const device of devices) {
    device.online = true
    device.loseAnswers = 0
    device.pageSize = 1000
    device.pagesLeft = Number.POSITIVE_INFINITY
  }
  await server.leaveRoom(user, 1_000_000)
  // The first time a device only learns that there is room again.
  for (const device of [...devices, ...devices, ...devices]) {
    await device.settle()
    expect(device.sync.status().problems).toEqual([])
  }
  await expectSame(server, user, devices)

  const tasks = new Map((await server.rows(user, 'tasks')).map((row) => [row.id, row]))
  expect([...created].filter((id) => !tasks.has(id))).toEqual([])
  const last = new Map(edits.map((one) => [`${one.id} ${one.field}`, one]))
  for (const { id, field } of last.values()) {
    const all = edits.filter((one) => one.id === id && one.field === field)
    const latest = Math.max(...all.map((one) => one.at))
    const candidates = all.filter((one) => one.at >= latest - CLOCK_ERROR).map((one) => one.value)
    const times = JSON.stringify(all.map(({ value, at, device }) => [value, at - latest, device]))
    expect(candidates, `${field} by edit time and device: ${times}`).toContain(
      tasks.get(id)?.[field],
    )
  }
  const kept = (await server.rows(user, 'journal_entries')).map((row) => row.plain_text)
  for (const text of texts) expect(kept).toContain(text)

  for (const device of devices) {
    device.sync.stop()
    device.data.close()
  }
}

/** Many runs. When one fails, its seed is in the message: put it in `SEED` to run only that one. */
export async function randomRuns(server: TestServer, runs: number, steps: number): Promise<void> {
  const only = process.env.SEED
  const first = Math.floor(Math.random() * 1e9)
  const seeds = only ? [Number(only)] : Array.from({ length: runs }, (_, n) => first + n)
  for (const seed of seeds) {
    try {
      await randomRun(server, seed, steps)
    } catch (error) {
      throw new Error(`Failed with SEED=${seed}`, { cause: error })
    }
  }
}
