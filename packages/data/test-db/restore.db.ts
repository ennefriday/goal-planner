/**
 * A server that was put back to an earlier state, as after a restore. What the devices had sent since then is only on
 * them. "What the server had" is how it was just before it was lost.
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { TABLES, type TableName } from '../src/tables'
import { expectSame, moment, TestDevice } from '../src/testing/harness'
import { admin, closePools, realServer } from './real-server'

afterAll(closePools)

const text = (words: string) => ({
  title: null,
  body: { type: 'doc', content: [{ type: 'text', text: words }] },
  plainText: words,
})

let user: string
let phone: TestDevice
let laptop: TestDevice
beforeEach(async () => {
  user = await realServer.newUser()
  phone = await TestDevice.start(realServer, user)
  laptop = await TestDevice.start(realServer, user)
  await phone.settle()
  await laptop.settle()
})

/** Every device syncs until nothing is left to say. Nobody is ever shown a problem. */
const settleAll = async (...devices: TestDevice[]) => {
  const all = devices.length ? devices : [phone, laptop]
  for (const device of [...all, ...all]) {
    await device.settle()
    expect(device.sync.status().problems).toEqual([])
  }
  await expectSame(realServer, user, all)
}

/** What the server has, without its own numbering. */
const contents = async () => {
  const all: Record<string, Record<string, unknown>[]> = {}
  for (const table of TABLES) {
    all[table] = (await realServer.rows(user, table))
      .map(({ rev: _, updated_at: __, ...row }) => row)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
  }
  return all
}
type Contents = Awaited<ReturnType<typeof contents>>

/** Also when each field was edited has to be the same, except for those that were empty from the start. */
const expectBack = async (before: Contents) => {
  const after = await contents()
  const cut = (all: Contents) =>
    JSON.parse(JSON.stringify(all, (key, value) => (key === 'field_times' ? undefined : value)))
  expect(cut(after)).toEqual(cut(before))
  for (const table of TABLES) {
    for (const [n, row] of (before[table] ?? []).entries()) {
      const times = Object.entries(row.field_times as object).filter(
        ([field]) => row[field] !== null,
      )
      expect(after[table]?.[n]?.field_times, table).toMatchObject(Object.fromEntries(times))
    }
  }
}
const texts = async () =>
  (await realServer.rows(user, 'journal_entries')).map((row) => row.plain_text).sort()
const taskOn = async (device: TestDevice, id: string) => (await device.data.tasks.get(id))?.task

/** One of everything, in the app's own way. */
const workOn = async ({ data }: TestDevice, name: string) => {
  const area = await data.categories.create({
    name: `${name} area`,
    icon: 'music',
    color: 'mental',
  })
  const goal = await data.goals.create({
    title: `${name} goal`,
    categoryId: area,
    progressMode: 'number',
    numberTarget: 10,
  })
  await data.goals.addUpdate(goal, { value: 0 })
  await data.habits.create({ name: `${name}, daily`, schedule: { type: 'daily' } })
  const plan = await data.plans.create({ title: 'Plan', parent: { type: 'goals', id: goal } })
  const milestone = await data.milestones.create({
    title: 'Milestone',
    parent: { type: 'plans', id: plan },
  })
  const task = await data.tasks.create({
    title: `${name} task`,
    parent: { type: 'milestones', id: milestone },
  })
  await data.tasks.addChecklistItem(task, { title: 'Item' })
  const habit = await data.habits.create({
    name: `${name} habit`,
    schedule: { type: 'weekly', timesPerPeriod: 2 },
    times: [{ time: '07:15' }],
    parent: { type: 'tasks', id: task },
  })
  await data.habits.tick(habit)
  const routine = await data.routines.create({ name: `${name} routine` }, [{ habitId: habit }])
  await data.checkIns.saveMorning({ topTaskIds: [task] })
  const tag = await data.journal.createTag(name)
  const entry = await data.journal.create({ ...text(`${name} text`), goalId: goal, mood: 4 }, [tag])
  return { area, goal, plan, milestone, task, habit, routine, entry }
}

it('everything made after the backup comes back, exactly as it was', async () => {
  await workOn(phone, 'Before')
  await settleAll()
  const restore = await realServer.backup(user)
  const mine = await workOn(phone, 'After')
  await settleAll()
  await moment()
  // Later edits, so that the fields of one row are of different ages.
  await laptop.data.tasks.update(mine.task, { notes: 'Added later' })
  await laptop.data.habits.changeSchedule(mine.habit, {
    schedule: { type: 'every_n_days', everyNDays: 3 },
  })
  await laptop.data.habits.end(mine.habit)
  await laptop.data.profile.update({ displayName: 'Ada' })
  await settleAll()
  const before = await contents()

  await restore()
  await settleAll()
  await expectBack(before)
})

it('one device alone brings back what the others made, too', async () => {
  const restore = await realServer.backup(user)
  await workOn(phone, 'Phone')
  await settleAll()
  const before = await contents()
  await restore()
  await settleAll(laptop)
  await expectBack(before)
})

it('also when the server has moved on past the number the device knows', async () => {
  const restore = await realServer.backup(user)
  const lost = await phone.data.tasks.create({ title: 'Lost' })
  await settleAll()
  await restore()
  const tablet = await TestDevice.start(realServer, user)
  await tablet.settle()
  for (let n = 0; n < 20; n++) await tablet.data.tasks.create({ title: `Task ${n}` })
  await tablet.settle()
  await settleAll(phone, laptop, tablet)
  expect((await taskOn(tablet, lost))?.title).toBe('Lost')
  expect(await phone.data.tasks.list()).toHaveLength(21)
})

it('devices that knew different things end the same, with the latest of each field', async () => {
  const id = await phone.data.tasks.create({ title: 'Start' })
  await settleAll()
  const restore = await realServer.backup(user)
  await moment()
  await phone.data.tasks.update(id, { title: 'Second', notes: 'From the phone' })
  await phone.settle()
  await laptop.settle()
  // From here on the phone hears nothing more.
  await moment()
  await laptop.data.tasks.update(id, { title: 'Third', priority: 2 })
  await laptop.settle()
  await restore()
  await settleAll()
  expect(await taskOn(phone, id)).toMatchObject({
    title: 'Third',
    notes: 'From the phone',
    priority: 2,
  })
})

it('an edit that was never sent is not beaten by an older one that comes back', async () => {
  const id = await phone.data.tasks.create({ title: 'Start' })
  await settleAll()
  const restore = await realServer.backup(user)
  await moment()
  await laptop.data.tasks.update(id, { title: 'Older' })
  await laptop.settle()
  await moment()
  await phone.data.tasks.update(id, { title: 'Newer, on the phone only' })
  await moment()
  await laptop.data.tasks.update(id, { priority: 1 })
  await laptop.settle()
  await restore()
  await phone.settle()
  await settleAll()
  expect(await taskOn(laptop, id)).toMatchObject({ title: 'Newer, on the phone only', priority: 1 })
})

it('a device that was away since before the backup loses nothing and undoes nothing', async () => {
  const id = await phone.data.tasks.create({ title: 'Start' })
  const old = await phone.data.tasks.create({ title: 'To be removed' })
  await settleAll()
  await laptop.data.tasks.update(id, { notes: 'Written away' })
  const own = await laptop.data.tasks.create({ title: 'Made away' })
  await phone.data.goals.create({ title: 'More' })
  await phone.settle()
  const restore = await realServer.backup(user)
  await moment()
  await phone.data.tasks.update(id, { title: 'After the backup' })
  await phone.data.tasks.trash(old)
  await phone.settle()
  await restore()
  // In both orders: the one that was away comes first here.
  await laptop.settle()
  await settleAll()
  expect(await taskOn(phone, id)).toMatchObject({
    title: 'After the backup',
    notes: 'Written away',
  })
  expect((await taskOn(phone, own))?.title).toBe('Made away')
  expect((await laptop.data.trash.list()).map((item) => item.id)).toEqual([old])
})

it('an edit that reaches the restored server first makes no half item out of what it lost', async () => {
  const restore = await realServer.backup(user)
  const id = await phone.data.tasks.create({ title: 'Lost' })
  await settleAll()
  await moment()
  await laptop.data.tasks.update(id, { notes: 'From the laptop' })
  await laptop.settle()
  const made = (await taskOn(phone, id))?.createdAt
  await restore()
  // It has asked for the time just now, so it doesn't ask again before it sends.
  await phone.data.tasks.update(id, { title: 'Sent first' })
  await phone.settle()
  expect(phone.sent.at(-1)?.every(({ again }) => again)).toBe(false)
  await settleAll()
  expect(await taskOn(phone, id)).toMatchObject({
    title: 'Sent first',
    notes: 'From the laptop',
    createdAt: made,
  })
})

it('unsent work on something the server lost arrives without a complaint', async () => {
  const restore = await realServer.backup(user)
  const { goal, task, habit, entry } = await workOn(phone, 'After')
  await settleAll()
  await moment()
  await laptop.data.tasks.update(task, { title: 'Changed away' })
  await laptop.data.tasks.create({ title: 'Under it', parent: { type: 'goals', id: goal } })
  await laptop.data.habits.untick(habit)
  const base = (await laptop.data.journal.get(entry))?.entry.textChangeId ?? null
  await laptop.data.journal.saveText(entry, text('Written on, away'), base)
  await restore()
  await laptop.settle()
  await settleAll()
  expect((await taskOn(phone, task))?.title).toBe('Changed away')
  expect(await phone.data.tasks.list()).toHaveLength(2)
  expect(await texts()).toEqual(['Written on, away'])
})

it('a full account takes back what was lost as soon as there is room, with what was edited since', async () => {
  const restore = await realServer.backup(user)
  const id = await phone.data.tasks.create({ title: 'Lost' })
  await phone.settle()
  await restore()
  await realServer.leaveRoom(user, 0)
  await phone.settle()
  expect(phone.sync.status()).toMatchObject({ full: true, problems: [] })
  await phone.data.tasks.update(id, { title: 'Edited' })
  await phone.settle()
  await phone.data.tasks.update(id, { notes: 'And more' })
  await phone.settle()
  expect(phone.sync.status().problems).toEqual([])
  await realServer.leaveRoom(user, 1_000_000)
  await phone.settle() // It learns that there is room
  await settleAll()
  expect(await taskOn(laptop, id)).toMatchObject({ title: 'Edited', notes: 'And more' })
})

describe('deleting', () => {
  it('what was deleted after the backup stays deleted, what was restored stays', async () => {
    const [gone, back] = [
      await phone.data.goals.create({ title: 'Gone' }),
      await phone.data.goals.create({ title: 'Back' }),
    ]
    await phone.data.goals.trash(back)
    await settleAll()
    const restore = await realServer.backup(user)
    await moment()
    await phone.data.goals.trash(gone)
    await laptop.data.trash.restore('goals', back)
    const made = await phone.data.tasks.create({ title: 'Made and deleted' })
    await phone.settle()
    await moment()
    await phone.data.tasks.trash(made)
    await settleAll()
    await restore()
    await settleAll()
    for (const { data } of [phone, laptop]) {
      expect((await data.goals.list()).map(({ goal }) => goal.title)).toEqual(['Back'])
      expect((await data.trash.list()).map((item) => item.id).sort()).toEqual([gone, made].sort())
    }
  })

  it('what is gone for good does not come back to life, whoever comes first', async () => {
    const kept = await workOn(phone, 'Old')
    await settleAll()
    const restore = await realServer.backup(user)
    const made = await phone.data.tasks.create({ title: 'New, then deleted' })
    await phone.data.checkIns.saveMorning({ topTaskIds: [made] })
    await settleAll()
    // The laptop is away from here on, and still has both.
    await phone.data.tasks.trash(made)
    await phone.data.goals.trash(kept.goal)
    await phone.data.habits.trash(kept.habit)
    await phone.settle()
    for (const table of ['goals', 'plans', 'milestones', 'tasks', 'habits']) {
      await admin.query(
        `update ${table} set deleted_at = deleted_at - interval '31 days' where user_id = $1`,
        [user],
      )
    }
    await admin.query('select purge_trash()')
    await phone.settle()
    expect(await phone.data.trash.list()).toEqual([])

    await restore()
    await phone.settle()
    await settleAll()
    for (const { data } of [phone, laptop]) {
      expect(await data.goals.list()).toEqual([])
      expect(await data.habits.get(kept.habit)).toBeNull()
      expect(await data.tasks.get(made)).toBeNull()
      expect((await data.tasks.get(kept.task))?.task).toMatchObject({ categoryId: kept.area })
    }
  })
})

it('a name that was erased with its item does not come back with the history', async () => {
  const restore = await realServer.backup(user)
  const task = await phone.data.tasks.create({ title: 'A secret' })
  await settleAll()
  const old = await phone.data.tasks.create({ title: 'Before the backup' })
  await settleAll()
  const later = await realServer.backup(user)
  await phone.data.tasks.trash(task)
  await phone.data.tasks.trash(old)
  await phone.settle()
  expect(await phone.sync.emptyTrash()).toBe(true)
  const lines = async () => JSON.stringify(await realServer.rows(user, 'activity'))
  expect(await lines()).not.toContain('secret')

  // The laptop slept through it and still has the name.
  await restore()
  await phone.settle()
  await settleAll()
  expect(await lines()).not.toContain('secret')
  expect(await laptop.data.tasks.list()).toEqual([])

  // This backup still has the task. It goes into the trash again, and its name goes with it when that is emptied.
  await later()
  await settleAll()
  expect(await laptop.data.tasks.list()).toEqual([])
  expect(await laptop.sync.emptyTrash()).toBe(true)
  await settleAll()
  expect(await lines()).not.toContain('secret')
})

describe('journal text', () => {
  const start = async () => {
    const id = await phone.data.journal.create(text('Start'))
    await settleAll()
    return id
  }
  const write = async (device: TestDevice, id: string, words: string) => {
    await moment()
    const base = (await device.data.journal.get(id))?.entry.textChangeId ?? null
    await device.data.journal.saveText(id, text(words), base)
  }

  it('a text that was written on after the backup is one text, not two', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(phone, id, 'Start, middle')
    await settleAll() // The laptop stays at this one
    await write(phone, id, 'Start, middle, end')
    await phone.settle()
    await phone.data.journal.update(id, { mood: 5 })
    await phone.settle()
    await restore()
    await laptop.settle()
    await settleAll()
    expect(await texts()).toEqual(['Start, middle, end'])
    // And it goes on as one, on both.
    await write(laptop, id, 'Start, middle, end, more')
    await settleAll()
    expect(await texts()).toEqual(['Start, middle, end, more'])
  })

  it('the same when the newest text comes back first, and is written on before the older one', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(phone, id, 'Two')
    await settleAll()
    await write(phone, id, 'Three')
    await phone.settle()
    await restore()
    await phone.settle()
    await write(phone, id, 'Four')
    await phone.settle()
    await settleAll()
    expect(await texts()).toEqual(['Four'])
  })

  it('a text written away, on what the backup has, is kept beside the lost one', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(laptop, id, 'From the laptop, never sent')
    await write(phone, id, 'From the phone')
    await phone.settle()
    await restore()
    await laptop.settle()
    await settleAll()
    expect(await texts()).toEqual(['From the laptop, never sent', 'From the phone'])
    expect(await laptop.data.journal.versions(id)).toHaveLength(2)
  })

  it('two versions from before stay two, and get no more', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(phone, id, 'Phone')
    await write(laptop, id, 'Laptop')
    await settleAll()
    await write(phone, id, 'Laptop, written on')
    await phone.settle()
    await restore()
    await laptop.settle()
    await settleAll()
    expect(await texts()).toEqual(['Laptop, written on', 'Phone'])
    expect(await phone.data.journal.versions(id)).toHaveLength(2)
  })

  it('a text the server had put aside, before its writer could hear of it, is not lost', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(phone, id, 'Earlier, from the phone')
    await write(laptop, id, 'Later, from the laptop')
    await laptop.settle()
    // Sent, and the connection breaks before it can fetch that the server made an "other version" of it.
    phone.pagesLeft = 0
    await phone.sync.now()
    phone.pagesLeft = Number.POSITIVE_INFINITY
    expect((await phone.data.journal.versions(id)).length).toBe(1)
    await restore()
    await settleAll()
    expect(await texts()).toEqual(['Earlier, from the phone', 'Later, from the laptop'])
  })

  it('texts of two restored servers that never met are both kept', async () => {
    const id = await start()
    const first = await realServer.backup(user)
    await write(phone, id, 'From the phone')
    await first()
    const second = await realServer.backup(user)
    await write(laptop, id, 'From the laptop')
    await laptop.settle()
    await second()
    // This server has never heard of the laptop's text, and is lost before the laptop comes back.
    await phone.settle()
    const third = await realServer.backup(user)
    await phone.settle()
    await third()
    await laptop.settle()
    await settleAll()
    expect(await texts()).toEqual(['From the laptop', 'From the phone'])
  })

  it('an answer about a text that got lost is found again, although another device brought it back', async () => {
    const id = await start()
    const restore = await realServer.backup(user)
    await write(phone, id, 'Sent, no answer')
    phone.loseAnswers = 1
    await phone.sync.now()
    await laptop.settle()
    await restore()
    await laptop.settle()
    await write(laptop, id, 'Written on')
    await laptop.settle()
    await settleAll()
    expect(await texts()).toEqual(['Written on'])
  })
})

it('stops halfway, loses answers and is closed in between: nothing is lost or doubled', async () => {
  const restore = await realServer.backup(user)
  await workOn(phone, 'After')
  await phone.store.write(async (writer) => {
    for (let n = 0; n < 600; n++) await writer.create('tags', { name: `Tag ${n}` })
  })
  await settleAll()
  const before = await contents()
  await restore()
  phone.pageSize = 100
  for (const [lose, pages] of [
    [1, 9],
    [0, 1],
    [0, 3],
  ] as const) {
    phone.loseAnswers = lose
    phone.pagesLeft = pages
    await phone.sync.now()
    await phone.restart()
  }
  phone.pagesLeft = Number.POSITIVE_INFINITY
  await settleAll()
  await expectBack(before)
})

it('a second restore, also for a device that slept through the first', async () => {
  const first = await realServer.backup(user)
  const id = await phone.data.tasks.create({ title: 'One' })
  await settleAll()
  await first()
  // Only a new tablet works on the restored server, and gets far past the old numbers.
  const tablet = await TestDevice.start(realServer, user)
  await tablet.settle()
  for (let n = 0; n < 20; n++) await tablet.data.tasks.create({ title: `Task ${n}` })
  await tablet.settle()
  const second = await realServer.backup(user)
  const late = await tablet.data.tasks.create({ title: 'Late' })
  await tablet.settle()
  await second()
  await settleAll(laptop, tablet, phone)
  expect((await taskOn(tablet, id))?.title).toBe('One')
  expect((await taskOn(phone, late))?.title).toBe('Late')
  expect(await phone.data.tasks.list()).toHaveLength(22)
})

it('nobody is told that something was done, only because it was sent again', async () => {
  const habit = await phone.data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
  await settleAll()
  const restore = await realServer.backup(user)
  await phone.data.habits.tick(habit)
  await phone.settle()
  await restore()
  const told: TableName[] = []
  phone.sync.onSent((changes) => told.push(...changes.map(({ table }) => table)))
  await phone.data.tasks.create({ title: 'New' })
  await phone.settle()
  expect([...new Set(told)].sort()).toEqual(['activity', 'tasks'])
})
