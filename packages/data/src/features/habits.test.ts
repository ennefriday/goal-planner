import { addDays, type Day } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { InputError } from '../input'
import { offlineData } from '../testing/harness'

// 2026-12-21 is a Monday. Lagos is one hour ahead of UTC.
const MONDAY = '2026-12-21'
const noon = (day: Day) => `${day}T11:00:00Z`

let world: Awaited<ReturnType<typeof offlineData>>
const go = (day: Day) => {
  world.clock.now = noon(day)
}
beforeEach(async () => {
  world = await offlineData(noon(MONDAY))
})

const daily = { type: 'daily' } as const
const get = async (id: string) => {
  const habit = await world.data.habits.get(id)
  if (!habit) throw new Error('No such habit')
  return habit
}

describe('creating', () => {
  it('starts today, with its schedule under a fixed id and its times in order', async () => {
    const { data, store } = world
    const id = await data.habits.create({
      name: '  Pray ',
      schedule: daily,
      times: [{ time: '18:30', followUps: 0 }, { time: '05:00' }],
    })
    expect(await get(id)).toMatchObject({
      habit: { name: 'Pray', kind: 'tick', status: 'active' },
      schedule: daily,
      times: [
        { time: '05:00', followUps: null },
        { time: '18:30', followUps: 0 },
      ],
      streak: { current: 0 },
    })
    expect(await store.db.habit_schedules.toArray()).toMatchObject([
      { habitId: id, startsOn: MONDAY, weekStart: 'monday', targetAmount: null },
    ])
  })

  it.each([
    [{ name: ' ', schedule: daily }, 'name', 'Give it a name'],
    [
      { name: 'A', schedule: { type: 'weekdays', weekdays: [] } },
      'schedule.weekdays',
      'Choose at least one day',
    ],
    [
      { name: 'A', schedule: { type: 'weekdays', weekdays: [1, 1] } },
      'schedule.weekdays',
      'Choose each day once',
    ],
    [
      { name: 'A', schedule: { type: 'weekly' } },
      'schedule.timesPerPeriod',
      'Choose a whole number from 1 to 7',
    ],
    [
      { name: 'A', schedule: { type: 'every_n_days' } },
      'schedule.everyNDays',
      'Choose a whole number from 1 to 366',
    ],
    [{ name: 'A', schedule: { type: 'hourly' } }, 'schedule.type', 'Choose how often'],
    [{ name: 'A', kind: 'amount', schedule: daily }, 'targetAmount', 'Enter a number above 0'],
    [{ name: 'A', schedule: daily, times: [{ time: '25:00' }] }, 'times.0.time', 'Choose a time'],
  ])('refuses %j', async (input, field, message) => {
    const created = world.data.habits.create(input as never)
    await expect(created).rejects.toMatchObject({ message, fields: { [field]: message } })
    expect(await world.store.db.outbox.count()).toBe(0)
  })
})

describe('ticking', () => {
  it('allows today and the two days before, and nothing else', async () => {
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    go(addDays(MONDAY, 4))
    const { tick } = world.data.habits
    await tick(id)
    await tick(id, addDays(MONDAY, 3))
    await tick(id, addDays(MONDAY, 2))
    await expect(tick(id, addDays(MONDAY, 1))).rejects.toThrow('Only today and the two days before')
    await expect(tick(id, addDays(MONDAY, 5))).rejects.toThrow("This day hasn't come yet")
    await expect(world.data.habits.untick(id, MONDAY)).rejects.toThrow('Only today')
    expect((await get(id)).streak?.current).toBe(3)
    expect((await get(id)).consistency[7]).toBe(50)
  })

  it('refuses days before the habit started, while it is paused, and after it ended', async () => {
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    const { tick, pause, resume, end } = world.data.habits
    await expect(tick(id, addDays(MONDAY, -1))).rejects.toThrow("hadn't started yet")
    await pause(id)
    await expect(tick(id)).rejects.toThrow('paused')
    await resume(id)
    await tick(id)
    await end(id)
    go(addDays(MONDAY, 1))
    await expect(tick(id)).rejects.toThrow('ended')
    await tick(id, MONDAY)
  })

  it('ticking twice, or unticking what was never ticked, sends nothing', async () => {
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    await world.data.habits.untick(id)
    expect(await world.queued('habit_logs')).toEqual([])
    await world.data.habits.tick(id)
    await world.data.habits.tick(id)
    expect(await world.queued('habit_logs')).toHaveLength(1)
  })

  it('belongs to the day before until "My day ends at"', async () => {
    const { data, clock } = world
    await data.profile.update({ dayEndsAt: 180 })
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    clock.now = '2026-12-22T01:30:00Z' // 02:30 in Lagos
    expect(await data.today()).toBe(MONDAY)
    await data.habits.tick(id)
    clock.now = '2026-12-22T02:30:00Z'
    expect(await data.today()).toBe('2026-12-22')
    expect((await get(id)).logs).toMatchObject([
      { day: MONDAY, timeZone: 'Africa/Lagos', loggedAt: '2026-12-22T01:30:00.000Z' },
    ])
  })

  it('is done when an amount reaches its target, and a tick fills it up', async () => {
    const id = await world.data.habits.create({
      name: 'Water',
      kind: 'amount',
      unit: 'glasses',
      targetAmount: 8,
      schedule: daily,
    })
    const log = async () => (await get(id)).logs[0]
    await world.data.habits.setAmount(id, 5)
    expect(await log()).toMatchObject({ amount: 5, done: false })
    await world.data.habits.setAmount(id, 9)
    expect(await log()).toMatchObject({ amount: 9, done: true })
    await world.data.habits.untick(id)
    expect(await log()).toMatchObject({ amount: 0, done: false })
    await world.data.habits.tick(id)
    expect(await log()).toMatchObject({ amount: 8, done: true })
    await expect(world.data.habits.setAmount(id, -1)).rejects.toThrow('Enter 0 or more')
  })
})

describe('changing the schedule', () => {
  it('starts today, or tomorrow once today is ticked, and keeps older days as they were', async () => {
    const { data, store } = world
    const id = await data.habits.create({ name: 'Run', schedule: daily })
    await data.habits.tick(id)
    go(addDays(MONDAY, 2))
    await data.habits.tick(id)
    await data.habits.changeSchedule(id, { schedule: { type: 'weekly', timesPerPeriod: 3 } })
    const starts = async () =>
      (await store.db.habit_schedules.toArray()).map((row) => `${row.startsOn} ${row.type}`).sort()
    expect(await starts()).toEqual(['2026-12-21 daily', '2026-12-24 weekly'])
    // Today is no longer ticked, so the next change starts today and leaves nothing behind for tomorrow.
    await data.habits.untick(id)
    await data.habits.changeSchedule(id, { schedule: { type: 'monthly', timesPerPeriod: 3 } })
    expect(await starts()).toEqual(['2026-12-21 daily', '2026-12-23 monthly', '2026-12-24 monthly'])
  })

  it('keeps the cycle when only the target of "every N days" changes', async () => {
    const { data } = world
    const id = await data.habits.create({
      name: 'Water plants',
      kind: 'amount',
      targetAmount: 1,
      schedule: { type: 'every_n_days', everyNDays: 3 },
    })
    go(addDays(MONDAY, 1))
    await data.habits.changeSchedule(id, { targetAmount: 2 })
    expect(await world.queued('habit_schedules')).toMatchObject([
      { starts_on: MONDAY, anchor_on: MONDAY, target_amount: 1 },
      { starts_on: '2026-12-22', anchor_on: MONDAY, target_amount: 2, every_n_days: 3 },
    ])
    const names = async (day: Day) => (await data.day(day)).habits.length
    expect([await names('2026-12-22'), await names('2026-12-24')]).toEqual([0, 1])
    // Another rhythm starts a new cycle.
    await data.habits.changeSchedule(id, { schedule: { type: 'every_n_days', everyNDays: 2 } })
    expect((await world.queued('habit_schedules')).at(-1)).toMatchObject({
      anchor_on: '2026-12-22',
      every_n_days: 2,
      target_amount: 2,
    })
  })

  it('a new first weekday applies from now on', async () => {
    const { data, store } = world
    const id = await data.habits.create({
      name: 'Run',
      schedule: { type: 'weekly', timesPerPeriod: 2 },
    })
    go(addDays(MONDAY, 9))
    await data.profile.update({ weekStart: 'sunday' })
    const rows = await store.db.habit_schedules.where('habitId').equals(id).sortBy('startsOn')
    expect(rows.map((row) => [row.startsOn, row.weekStart])).toEqual([
      [MONDAY, 'monday'],
      ['2026-12-30', 'sunday'],
    ])
  })
})

describe('updating', () => {
  it('saves fields, schedule and times together', async () => {
    const { data, store } = world
    const id = await data.habits.create({
      name: 'Read',
      schedule: daily,
      times: [{ time: '06:00' }],
    })
    go(addDays(MONDAY, 1))
    await data.habits.update(id, {
      name: 'Read more',
      schedule: { type: 'weekly', timesPerPeriod: 3 },
      times: [{ time: '18:00' }],
    })
    expect(await get(id)).toMatchObject({
      habit: { name: 'Read more' },
      schedule: { type: 'weekly', timesPerPeriod: 3 },
      times: [{ time: '18:00' }],
    })
    expect(await store.db.habit_schedules.count()).toBe(2)
  })

  it('saves nothing when one part is wrong', async () => {
    const { data } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    const wrong = data.habits.update(id, { name: 'Write', times: [{ time: 'noon' }] })
    await expect(wrong).rejects.toMatchObject({ fields: { 'times.0.time': 'Choose a time' } })
    expect((await get(id)).habit.name).toBe('Read')
  })

  it('leaves the schedule alone when only the name changes', async () => {
    const { data, store } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    go(addDays(MONDAY, 1))
    await data.habits.update(id, { name: 'Write' })
    expect(await store.db.habit_schedules.count()).toBe(1)
  })

  it('a time that two devices added is one time, and the next edit tidies it up', async () => {
    const { data, store } = world
    const six = { time: '06:00' }
    const id = await data.habits.create({ name: 'Read', schedule: daily, times: [six] })
    await store.write((w) => w.create('habit_times', { habitId: id, ...six }))
    expect((await get(id)).times).toEqual([{ time: '06:00', followUps: null }])
    await data.habits.update(id, { times: [six, { time: '18:00' }] })
    const left = (await store.db.habit_times.toArray()).filter((row) => !row.deletedAt)
    expect(left.map((row) => row.time).sort()).toEqual(['06:00', '18:00'])
  })

  it('keeps the order the user chose, with new habits last', async () => {
    const { data } = world
    const create = (name: string) => data.habits.create({ name, schedule: daily })
    const [a, b, c] = [await create('A'), await create('B'), await create('C')]
    await data.habits.setOrder([c, a, b])
    await create('D')
    const names = (await data.habits.list()).map(({ habit }) => habit.name)
    expect(names).toEqual(['C', 'A', 'B', 'D'])
    expect((await data.day(MONDAY)).habits.map(({ habit }) => habit.name)).toEqual(names)
  })
})

describe('the last seven days', () => {
  it('come with the list, oldest first', async () => {
    const { data } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.tick(id)
    go(addDays(MONDAY, 2))
    const [read] = await data.habits.list()
    expect(read?.week.map(({ mark }) => mark)).toEqual([
      'none',
      'none',
      'none',
      'none',
      'done',
      'missed',
      'open',
    ])
    expect(read?.week.at(-1)?.day).toBe('2026-12-23')
  })
})

describe('pausing until a day', () => {
  let id: string
  beforeEach(async () => {
    id = await world.data.habits.create({ name: 'Read', schedule: daily })
  })
  const state = async () => (await world.data.day(await world.data.today())).habits[0]?.state

  it('rests up to that day, then goes on by itself with its streak', async () => {
    const { data } = world
    await data.habits.tick(id)
    await data.habits.pause(id, addDays(MONDAY, 3))
    expect(await get(id)).toMatchObject({
      status: 'paused',
      pause: { startsOn: '2026-12-22', endsOn: '2026-12-24' },
    })
    expect(await state()).toBe('done')
    go(addDays(MONDAY, 3))
    expect(await state()).toBe('paused')
    await expect(data.habits.tick(id)).rejects.toThrow('paused')
    go(addDays(MONDAY, 4))
    expect(await state()).toBe('open')
    expect(await get(id)).toMatchObject({ status: 'active', pause: null })
    await data.habits.tick(id)
    expect((await get(id)).streak?.current).toBe(2)
  })

  it('can be resumed early, before it starts or in the middle', async () => {
    const { data, store } = world
    await data.habits.pause(id, addDays(MONDAY, 6))
    await data.habits.resume(id)
    expect((await get(id)).pause).toBeNull()
    await data.habits.pause(id, addDays(MONDAY, 6))
    go(addDays(MONDAY, 2))
    await data.habits.resume(id)
    expect(await get(id)).toMatchObject({ status: 'active', pause: null })
    expect(await state()).toBe('open')
    const left = (await store.db.habit_pauses.toArray()).filter((pause) => !pause.deletedAt)
    expect(left).toMatchObject([{ startsOn: MONDAY, endsOn: '2026-12-22' }])
  })

  it('is replaced by the next pause, and cut short when the habit ends', async () => {
    const { data } = world
    await data.habits.pause(id, addDays(MONDAY, 6))
    await data.habits.pause(id)
    expect((await get(id)).pause).toEqual(expect.objectContaining({ endsOn: null }))
    await data.habits.resume(id)
    await data.habits.pause(id, addDays(MONDAY, 6))
    go(addDays(MONDAY, 1))
    await data.habits.end(id)
    expect(await get(id)).toMatchObject({ status: 'ended', pause: null })
    await data.habits.reopen(id)
    expect((await get(id)).status).toBe('active')
  })

  it.each(['2026-12-20', 'soon', ''])('refuses %s', async (until) => {
    await expect(world.data.habits.pause(id, until)).rejects.toBeInstanceOf(InputError)
    expect((await get(id)).status).toBe('active')
  })

  it('resuming a habit that is not paused does nothing', async () => {
    const before = await world.store.db.outbox.count()
    await world.data.habits.resume(id)
    expect(await world.store.db.outbox.count()).toBe(before)
  })
})

describe('pausing and ending', () => {
  const tickEach = async (id: string, from: Day, days: number) => {
    for (let n = 0; n < days; n++) {
      go(addDays(from, n))
      await world.data.habits.tick(id)
    }
  }

  it('a pause keeps the streak, and starts tomorrow once today is ticked', async () => {
    const { data, store } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    await tickEach(id, MONDAY, 3)
    await data.habits.pause(id)
    expect(await store.db.habit_pauses.toArray()).toMatchObject([
      { startsOn: '2026-12-24', endsOn: null },
    ])
    go(addDays(MONDAY, 10))
    expect((await data.day(await data.today())).habits).toMatchObject([{ state: 'paused' }])
    await data.habits.resume(id)
    await data.habits.tick(id)
    expect((await get(id)).streak?.current).toBe(4)
  })

  it('pausing and resuming at once leaves no pause', async () => {
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    await world.data.habits.pause(id)
    await world.data.habits.resume(id)
    await world.data.habits.tick(id)
    expect((await get(id)).streak?.current).toBe(1)
  })

  it('a pause left open on an active habit never counts, not even after the next one', async () => {
    const { data, store } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    // As two offline devices can leave it: one paused, the other resumed later.
    await store.write((w) => w.create('habit_pauses', { habitId: id, startsOn: MONDAY }))
    await tickEach(id, MONDAY, 3)
    expect((await get(id)).streak?.current).toBe(3)
    go(addDays(MONDAY, 3))
    await data.habits.pause(id)
    go(addDays(MONDAY, 5))
    await data.habits.resume(id)
    expect((await get(id)).streak?.current).toBe(3)
  })

  it('an ended habit keeps its streak, and carries on when it is opened again', async () => {
    const { data } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    await tickEach(id, MONDAY, 3)
    await data.habits.end(id)
    go(addDays(MONDAY, 20))
    expect(await get(id)).toMatchObject({
      habit: { status: 'ended', endedOn: '2026-12-23' },
      streak: { current: 3 },
    })
    expect((await data.day(await data.today())).habits).toEqual([])
    await data.habits.reopen(id)
    await data.habits.tick(id)
    expect((await get(id)).streak?.current).toBe(4)
  })
})

describe('badges', () => {
  const keys = async () => (await world.data.badges.list()).map((badge) => badge.key)

  it('are earned once and stay', async () => {
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    for (let n = 0; n < 7; n++) {
      go(addDays(MONDAY, n))
      await world.data.habits.tick(id)
    }
    expect((await keys()).sort()).toEqual(['first_full_week', 'first_habit', 'streak_days_7'])
    await world.data.habits.trash(id)
    expect(await keys()).toHaveLength(3)
  })

  it('a full week needs every scheduled habit, from the start of the week', async () => {
    const { data } = world
    const read = await data.habits.create({ name: 'Read', schedule: daily })
    const run = await data.habits.create({
      name: 'Run',
      schedule: { type: 'weekly', timesPerPeriod: 2 },
    })
    await data.habits.tick(run)
    for (let n = 0; n < 7; n++) {
      go(addDays(MONDAY, n))
      await data.habits.tick(read)
    }
    expect(await keys()).not.toContain('first_full_week')
    await data.habits.tick(run)
    expect(await keys()).toContain('first_full_week')
  })

  it('wait until a new device has everything', async () => {
    await world.store.db.state.update('sync', { complete: false })
    const id = await world.data.habits.create({ name: 'Read', schedule: daily })
    await world.data.habits.tick(id)
    expect(await keys()).toEqual([])
    expect((await get(id)).streak).toBeNull()
  })
})

describe('what a habit belongs to', () => {
  it('has a name, and the goal and life area it gets from there', async () => {
    const { data } = world
    const area = await data.categories.create({ name: 'Body', color: 'health', icon: 'shapes' })
    const goalId = await data.goals.create({ title: 'Run 10k', categoryId: area })
    const planId = await data.plans.create({
      title: 'Training',
      parent: { type: 'goals', id: goalId },
    })
    const taskId = await data.tasks.create({
      title: 'Buy shoes',
      parent: { type: 'plans', id: planId },
    })
    expect(await data.habits.linked({ type: 'tasks', id: taskId })).toMatchObject({
      title: 'Buy shoes',
      goal: { id: goalId, title: 'Run 10k' },
      area: { name: 'Body' },
    })
    const alone = await data.tasks.create({ title: 'Stretch' })
    expect(await data.habits.linked({ type: 'tasks', id: alone })).toMatchObject({
      title: 'Stretch',
      goal: null,
    })
    await data.tasks.trash(alone)
    expect(await data.habits.linked({ type: 'tasks', id: alone })).toBeNull()
  })
})

it('lists the habits in use, the archived ones, or both in one go', async () => {
  const { habits } = world.data
  const kept = await habits.create({ name: 'Read', schedule: daily })
  const old = await habits.create({ name: 'Walk', schedule: daily })
  await habits.archive(old)
  const ids = async (...how: Parameters<typeof habits.list>) =>
    (await habits.list(...how)).map(({ habit }) => habit.id)
  expect(await ids()).toEqual([kept])
  expect(await ids({ archived: true })).toEqual([old])
  expect(new Set(await ids({ archived: 'both' }))).toEqual(new Set([kept, old]))
})
