import { addDays, planReminders } from '@goalwren/domain'
import { beforeEach, expect, it } from 'vitest'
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
    .filter((each) => each.day === TODAY && each.kind !== 'follow_up')
    .map((each) => `${each.time} ${each.names.join()}`)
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
    settings: { enabled: true, generalTime: '21:15', followUps: 1 },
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
  expect((await data.reminders()).settings).toEqual({
    enabled: true,
    generalTime: '20:00',
    followUps: 2,
  })
  await data.notificationSettings.update('habits', { followUps: 9 })
  await data.notificationSettings.update('all', { enabled: false })
  expect(await data.notificationSettings.reminders()).toEqual({
    enabled: false,
    generalTime: '20:00',
    followUps: 2,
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
  expect(planned[0]).toMatchObject({ day: addDays(TODAY, 3), time: '06:00', kind: 'first' })
})
