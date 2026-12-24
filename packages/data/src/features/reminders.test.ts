import { addDays, NOTIFY_DEFAULTS, planReminders } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { fixedId } from '../ids'
import { fakeServer, offlineData, TestDevice } from '../testing/harness'

const TODAY = '2026-12-23'
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T04:00:00Z`) // 05:00 in Lagos
})

const names = async () => (await world.data.reminders()).habits.map((habit) => habit.name)
/** The habits reminded about today, by set time. */
const today = async () => {
  const moment = { now: new Date(world.clock.now), timeZone: world.clock.timeZone, snoozes: [] }
  return planReminders(await world.data.reminders(), moment)
    .filter(({ kind }) => kind !== 'follow_up')
    .flatMap(({ parts }) => parts)
    .filter(({ type, day }) => day === TODAY && ['habit', 'routine', 'general'].includes(type))
    .map(({ time, names }) => `${time} ${names.join()}`)
}

it('gives each habit with its times, and the settings', async () => {
  const { data } = world
  await data.habits.create({
    name: 'Pray',
    sort: 1,
    schedule: daily,
    times: [{ time: '18:00', followUps: 0 }, { time: '06:00' }],
  })
  await data.habits.create({ name: 'Read', sort: 2, schedule: daily })
  await data.profile.update({ dayEndsAt: 120 })
  await data.notificationSettings.update('habits', { time: '21:15', followUps: 1 })

  const facts = await data.reminders()
  expect(facts).toMatchObject({
    settings: { habits: { enabled: true, time: '21:15', followUps: 1 }, quiet: null },
    dayEndsAt: 120,
  })
  expect(facts.habits.map(({ name, times }) => ({ name, times }))).toEqual([
    {
      name: 'Pray',
      times: [
        { time: '06:00', followUps: null },
        { time: '18:00', followUps: 0 },
      ],
    },
    { name: 'Read', times: [] },
  ])
  expect(await today()).toEqual(['06:00 Pray', '18:00 Pray', '21:15 Read'])
})

it('has defaults until the user chooses, and never more than two follow-ups', async () => {
  const { data } = world
  expect((await data.reminders()).settings).toEqual(NOTIFY_DEFAULTS)
  await data.notificationSettings.update('habits', { followUps: 9 })
  await data.notificationSettings.update('all', { enabled: false })
  expect((await data.reminders()).settings).toMatchObject({
    enabled: false,
    habits: { enabled: true, time: '20:00', followUps: 2 },
  })
})

it('leaves out ended, archived and trashed habits, and keeps paused ones silent', async () => {
  const { habits } = world.data
  let sort = 0
  const add = (name: string) =>
    habits.create({ name, sort: sort++, schedule: daily, times: [{ time: '07:00' }] })
  const [, ended, archived, trashed, paused] = [
    await add('Stays'),
    await add('Ended'),
    await add('Archived'),
    await add('Trashed'),
    await add('Paused'),
  ]
  await habits.end(ended)
  await habits.archive(archived)
  await habits.trash(trashed)
  await habits.pause(paused)
  expect(await names()).toEqual(['Stays', 'Paused'])
  expect(await today()).toEqual(['07:00 Stays'])
  await habits.resume(paused)
  expect(await today()).toEqual(['07:00 Stays', '07:00 Paused'])
})

it('follows a tick, an untick and a changed time while watched', async () => {
  const { data } = world
  const id = await data.habits.create({ name: 'Pray', schedule: daily, times: [{ time: '06:00' }] })
  let seen = 0
  const watching = data.watch(data.reminders).subscribe({ next: () => seen++ })
  const after = async (change: () => Promise<void>) => {
    const before = seen
    await change()
    await expect.poll(() => seen).toBeGreaterThan(before)
    return today()
  }
  await expect.poll(() => seen).toBeGreaterThan(0)
  expect(await after(() => data.habits.tick(id))).toEqual([])
  expect(await after(() => data.habits.untick(id))).toEqual(['06:00 Pray'])
  expect(await after(() => data.habits.setTimes(id, [{ time: '08:00' }]))).toEqual(['08:00 Pray'])
  watching.unsubscribe()
})

it('sees a tick that arrives from another device', async () => {
  const server = fakeServer()
  const user = await server.newUser()
  const phone = await TestDevice.start(server, user)
  const laptop = await TestDevice.start(server, user)
  const id = await phone.data.habits.create({ name: 'Pray', schedule: daily })
  await phone.settle()
  await laptop.settle()
  await laptop.data.habits.tick(id)
  await laptop.settle()
  const logs = async () => (await phone.data.reminders()).habits[0]?.history.logs.length
  expect(await logs()).toBe(0)
  await phone.settle()
  expect(await logs()).toBe(1)
})

it('reads only the last weeks of a year of logs, and still knows this month', async () => {
  const { store, data } = world
  world.clock.now = '2025-12-23T04:00:00Z'
  const ids: string[] = []
  for (let n = 0; n < 20; n++) {
    ids.push(
      await data.habits.create({
        name: `Habit ${n}`,
        schedule: n % 2 ? daily : { type: 'monthly', timesPerPeriod: 20 },
        times: [{ time: '06:00' }],
      }),
    )
  }
  const row = { createdAt: '', updatedAt: '', deletedAt: null, rev: 1, amount: null, done: true }
  await store.db.habit_logs.bulkAdd(
    ids.flatMap((habitId) =>
      Array.from({ length: 365 }, (_, n) => {
        const day = addDays('2025-12-23', n)
        const id = fixedId('habit_logs', habitId, day)
        return { ...row, id, habitId, day, loggedAt: null, timeZone: null }
      }),
    ),
  )
  world.clock.now = `${TODAY}T04:00:00Z`

  // The monthly habits were done 22 times this month, so only the daily ones are left.
  expect(await today()).toHaveLength(10)
  const [first] = (await data.reminders()).habits
  expect(first?.history.logs[0]?.day).toBe('2026-11-25')
})

it('a pause until a day is silent up to that day, then reminds again', async () => {
  const { data } = world
  const id = await data.habits.create({ name: 'Pray', schedule: daily, times: [{ time: '06:00' }] })
  await data.habits.pause(id, addDays(TODAY, 2))
  const moment = { now: new Date(world.clock.now), timeZone: world.clock.timeZone, snoozes: [] }
  const planned = planReminders(await data.reminders(), moment)
  const [first] = planned.filter(({ parts }) => parts[0]?.type === 'habit')
  expect(first).toMatchObject({ kind: 'first', parts: [{ day: addDays(TODAY, 3), time: '06:00' }] })
})

describe('the tasks that matter', () => {
  const facts = async () => {
    const { tasks, lateTasks } = await world.data.reminders()
    return { tasks: tasks.map(({ title }) => title), lateTasks }
  }
  const chosen = (reminderAt: string) => ({ remind: 'chosen', reminderAt }) as const

  it('are the open ones of the days ahead and just before, and the rest is counted', async () => {
    const { tasks } = world.data
    await tasks.create({ title: 'Later today', dueDate: TODAY, dueTime: '15:00' })
    await tasks.create({ title: 'Today', dueDate: TODAY })
    await tasks.create({ title: 'Yesterday', dueDate: addDays(TODAY, -1) })
    await tasks.create({ title: 'Long ago', dueDate: addDays(TODAY, -30) })
    await tasks.create({ title: 'Next year', dueDate: addDays(TODAY, 60) })
    await tasks.create({ title: 'Some day' })
    for (const [title, action] of [
      ['Done', 'complete'],
      ['Cancelled', 'cancel'],
      ['Gone', 'trash'],
    ] as const) {
      await tasks[action](await tasks.create({ title, dueDate: TODAY }))
      await tasks[action](await tasks.create({ title, dueDate: addDays(TODAY, -30) }))
    }
    expect(await facts()).toEqual({ tasks: ['Yesterday', 'Later today', 'Today'], lateTasks: 1 })
  })

  it('are also those with a chosen moment, whatever their date, each once', async () => {
    const { tasks } = world.data
    const soon = chosen('2026-12-25T09:00:00Z')
    await tasks.create({ title: 'Undated', ...soon })
    await tasks.create({ title: 'Far', dueDate: addDays(TODAY, 90), ...soon })
    await tasks.create({ title: 'Late', dueDate: addDays(TODAY, -30), ...soon })
    await tasks.create({ title: 'Too far', ...chosen('2027-03-01T09:00:00Z') })
    // A new one can't be chosen in the past, so it stands for one that got old.
    await tasks.update(await tasks.create({ title: 'Passed' }), chosen('2026-12-01T09:00:00Z'))
    await tasks.complete(await tasks.create({ title: 'Done', ...soon }))
    expect(await facts()).toEqual({ tasks: ['Late', 'Far', 'Undated'], lateTasks: 0 })
  })

  it('stay quick to read among 5,000', async () => {
    const { db } = world.store
    await world.data.tasks.create({ title: 'Call', dueDate: TODAY })
    const row = await db.tasks.toCollection().first()
    if (!row) throw new Error('No task')
    const day = (n: number) => addDays(TODAY, -(n % 700))
    await db.tasks.bulkAdd(
      Array.from({ length: 5000 }, (_, n) => {
        const done = { status: 'done', completedDay: day(n), completedAt: `${day(n)}T09:00:00Z` }
        const open = { status: 'todo', dueDate: n % 200 ? addDays(TODAY, 40) : null }
        return { ...row, id: `t${n}`, dueDate: day(n), ...(n % 20 ? done : open) } as typeof row
      }),
    )
    const read: number[] = []
    db.tasks.hook('reading', (task) => {
      read.push(1)
      return task
    })
    expect(await facts()).toEqual({ tasks: ['Call'], lateTasks: 0 })
    // The 4,750 finished ones are known from the indexes.
    expect(read.length).toBeLessThan(300)
  })
})

it('has the dates of what is still to be reached, as Progress judges it', async () => {
  const { goals, plans, milestones } = world.data
  const near = addDays(TODAY, 5)
  const goal = await goals.create({ title: 'Run', targetDate: near })
  await goals.create({ title: 'Far', targetDate: addDays(TODAY, 90) })
  await goals.create({ title: 'Late', targetDate: addDays(TODAY, -1) })
  const held = await goals.create({ title: 'On hold', targetDate: near })
  await milestones.create({ title: 'In held', dueDate: near, parent: { type: 'goals', id: held } })
  await goals.setStatus(held, 'on_hold')
  const plan = await plans.create({ title: 'Plan', parent: { type: 'goals', id: goal } })
  const exam = { title: 'Exam', dueDate: near, parent: { type: 'plans', id: plan } } as const
  const id = await milestones.create(exam)
  const deadlines = async () => (await world.data.reminders()).deadlines
  expect(await deadlines()).toEqual([
    { type: 'goal', id: goal, title: 'Run', day: near },
    { type: 'milestone', id, title: 'Exam', day: near },
  ])
  await plans.setStatus(plan, 'on_hold')
  expect(await deadlines()).toHaveLength(1)
  await goals.archive(goal)
  expect(await deadlines()).toEqual([])
})

it('knows which evenings have a check-in', async () => {
  const { checkIns } = world.data
  await checkIns.saveMorning({ topTaskIds: [] })
  expect((await world.data.reminders()).checkIns).toEqual([])
  await checkIns.saveEvening({ mood: 4 })
  expect((await world.data.reminders()).checkIns).toEqual([TODAY])
})

it('knows since when there is something to look back on, once all of it is here', async () => {
  const { data, store } = world
  expect(await data.reminders()).toMatchObject({ firstUse: null, weekStart: 'monday' })
  await data.tasks.complete(await data.tasks.create({ title: 'Call' }), '2026-12-20')
  await data.profile.update({ weekStart: 'sunday' })
  expect(await data.reminders()).toMatchObject({ firstUse: '2026-12-20', weekStart: 'sunday' })
  await store.db.state.update('sync', { complete: false })
  expect((await data.reminders()).firstUse).toBeNull()
})

it('is worked out again when anything it goes by changes', async () => {
  const { data } = world
  const task = await data.tasks.create({ title: 'Call' })
  const goal = await data.goals.create({ title: 'Run' })
  let seen: Awaited<ReturnType<typeof data.reminders>> | undefined
  const watching = data.watch(data.reminders).subscribe({ next: (facts) => (seen = facts) })
  const first = () => seen?.tasks[0]
  await expect.poll(() => seen).toBeDefined()
  await data.tasks.update(task, { dueDate: TODAY })
  await expect.poll(() => first()?.dueDate).toBe(TODAY)
  await data.tasks.update(task, { dueTime: '15:00', remind: '1h' })
  await expect.poll(() => first()?.remind).toBe('1h')
  await data.tasks.update(task, { dueDate: null, remind: null })
  await expect.poll(first).toBeUndefined()
  await data.tasks.update(task, { remind: 'chosen', reminderAt: '2026-12-24T09:00:00Z' })
  await expect.poll(() => first()?.title).toBe('Call')
  await data.tasks.complete(task)
  await expect.poll(first).toBeUndefined()
  await data.tasks.reopen(task)
  await expect.poll(() => first()?.title).toBe('Call')
  await data.goals.update(goal, { targetDate: TODAY })
  await expect.poll(() => seen?.deadlines.length).toBe(1)
  await data.goals.setStatus(goal, 'completed')
  await expect.poll(() => seen?.deadlines.length).toBe(0)
  await data.checkIns.saveEvening({ mood: 3 })
  await expect.poll(() => seen?.checkIns).toEqual([TODAY])
  await data.notificationSettings.update('morning', { time: '07:15' })
  await expect.poll(() => seen?.settings.morning.time).toBe('07:15')
  await data.notificationSettings.setQuiet({ from: '22:00', to: '07:00' })
  await expect.poll(() => seen?.settings.quiet).not.toBeNull()
  watching.unsubscribe()
})
