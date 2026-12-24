import { addDays, planReminders } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23' // a Wednesday
const YESTERDAY = addDays(TODAY, -1)
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T04:00:00Z`) // 05:00 in Lagos
})

type Extra = Partial<Parameters<typeof world.data.habits.create>[0]>
const addHabit = (name: string, more: Extra = {}) =>
  world.data.habits.create({ name, schedule: daily, ...more })
const water = () => addHabit('Water', { kind: 'amount', targetAmount: 8, unit: 'glasses' })
/** A routine and a way to answer its steps by number. */
async function routine(
  steps: Parameters<typeof world.data.routines.create>[1],
  more: object = {},
  day?: string,
) {
  const { routines } = world.data
  const id = await routines.create({ name: 'Morning', ...more }, steps)
  const now = async () => (await routines.get(id, day))?.steps ?? []
  const all = (await routines.get(id))?.allSteps ?? []
  return {
    id,
    all,
    states: async () => (await now()).map(({ state }) => state),
    now,
    mark: (n: number, state: 'done' | 'open' | 'skipped', answer = {}) =>
      routines.markStep(id, all[n]?.id ?? '', state, answer),
  }
}
const logOf = async (habitId: string, day = TODAY) => {
  const { habits } = await world.data.day(day)
  const found = habits.find(({ habit }) => habit.id === habitId)
  return found && { state: found.state, amount: found.amount }
}

describe('answering a step', () => {
  it('done ticks the habit, and opening it again takes the tick back', async () => {
    const read = await addHabit('Read')
    const morning = await routine([{ habitId: read }, { title: 'Stretch' }])
    await morning.mark(0, 'done')
    expect(await logOf(read)).toMatchObject({ state: 'done' })
    expect(await morning.now()).toMatchObject([{ state: 'done', elsewhere: false }, {}])
    await morning.mark(0, 'open')
    expect(await logOf(read)).toMatchObject({ state: 'open' })
    expect(await morning.states()).toEqual(['open', 'open'])
  })

  it('skipping leaves the habit as it is', async () => {
    const read = await addHabit('Read')
    const morning = await routine([{ habitId: read }])
    await morning.mark(0, 'skipped')
    expect(await logOf(read)).toMatchObject({ state: 'open' })
    expect(await world.data.routines.get(morning.id)).toMatchObject({ complete: true })
  })

  it('shows a habit ticked elsewhere, and follows it when it is unticked there', async () => {
    const read = await addHabit('Read')
    const morning = await routine([{ habitId: read }])
    await world.data.habits.tick(read)
    expect(await morning.now()).toMatchObject([{ state: 'done', elsewhere: true }])
    await world.data.habits.untick(read)
    expect(await morning.states()).toEqual(['open'])
    // Done here, unticked there.
    await morning.mark(0, 'done')
    await world.data.habits.untick(read)
    expect(await morning.states()).toEqual(['open'])
  })

  it('a habit that counts is done here with part of its target, without being done for the day', async () => {
    const id = await water()
    const morning = await routine([{ habitId: id }])
    await morning.mark(0, 'done', { amount: 1 })
    expect(await logOf(id)).toEqual({ state: 'open', amount: 1 })
    expect(await morning.now()).toMatchObject([
      { state: 'done', amount: { now: 1, target: 8, unit: 'glasses', step: 1 } },
    ])
    await morning.mark(0, 'open', { amount: 0 })
    expect(await logOf(id)).toEqual({ state: 'open', amount: 0 })
    expect(await morning.states()).toEqual(['open'])
    await morning.mark(0, 'done')
    expect(await logOf(id)).toEqual({ state: 'done', amount: 8 })
  })

  it('refuses a step of another routine, and saves nothing when the habit refuses', async () => {
    const id = await water()
    const morning = await routine([{ habitId: id }])
    const evening = await routine([{ title: 'Lights out' }])
    await expect(
      world.data.routines.markStep(morning.id, evening.all[0]?.id ?? '', 'done'),
    ).rejects.toThrow('no longer exists')
    await expect(morning.mark(0, 'done', { amount: Number.NaN })).rejects.toThrow('Enter a number')
    expect(await morning.states()).toEqual(['open'])
  })
})

describe('days', () => {
  it('a routine started before midnight goes on for the day it was started on', async () => {
    const read = await addHabit('Read')
    const evening = await routine([{ title: 'Tidy up' }, { habitId: read }], {}, TODAY)
    await evening.mark(0, 'done', { day: TODAY })
    world.clock.now = '2026-12-23T23:05:00Z' // 00:05 on the 24th in Lagos
    await evening.mark(1, 'done', { day: TODAY })
    expect(await evening.states()).toEqual(['done', 'done'])
    expect(await logOf(read)).toMatchObject({ state: 'done' })
    expect(await logOf(read, addDays(TODAY, 1))).toMatchObject({ state: 'open' })
    expect((await world.data.routines.get(evening.id))?.steps[0]?.state).toBe('open')
  })

  it('follows the day the user chose to end later than midnight', async () => {
    await world.data.profile.update({ dayEndsAt: 180 })
    const evening = await routine([{ title: 'Tidy up' }], {}, TODAY)
    world.clock.now = '2026-12-24T01:00:00Z' // 02:00
    await evening.mark(0, 'done')
    expect(await evening.states()).toEqual(['done'])
  })

  it('takes answers for today and the two days before, and no others', async () => {
    const morning = await routine([{ title: 'Stretch' }])
    await morning.mark(0, 'done', { day: addDays(TODAY, -2) })
    await expect(morning.mark(0, 'done', { day: addDays(TODAY, -3) })).rejects.toThrow('Only today')
    await expect(morning.mark(0, 'done', { day: addDays(TODAY, 1) })).rejects.toThrow('come yet')
    expect(await morning.states()).toEqual(['open'])
  })
})

describe('habits that rest', () => {
  it('are left out for the day, and stay in the routine', async () => {
    const [sunday, paused, archived, ended, trashed] = [
      await addHabit('Call home', { schedule: { type: 'weekdays', weekdays: [0] } }),
      await addHabit('Run'),
      await addHabit('Paint'),
      await addHabit('Diary'),
      await addHabit('Old'),
    ]
    const steps = [sunday, paused, archived, ended, trashed].map((habitId) => ({ habitId }))
    const morning = await routine([...steps, { title: 'Stretch' }])
    await world.data.habits.pause(paused)
    await world.data.habits.archive(archived)
    world.clock.now = '2026-12-24T04:00:00Z'
    await world.data.habits.end(ended)
    world.clock.now = '2026-12-25T04:00:00Z'
    await world.data.habits.trash(trashed)
    const details = await world.data.routines.get(morning.id)
    expect(details?.steps.map(({ title }) => title)).toEqual(['Stretch'])
    expect(details?.allSteps.map(({ title }) => title)).toEqual([
      'Call home',
      'Run',
      'Paint',
      'Diary',
      'Stretch',
    ])
  })

  it('a routine with nothing to do is not on Today', async () => {
    const run = await addHabit('Run')
    await routine([{ habitId: run }])
    expect((await world.data.day(TODAY)).routines).toHaveLength(1)
    await world.data.habits.pause(run)
    expect((await world.data.day(TODAY)).routines).toEqual([])
  })
})

describe('changing a routine', () => {
  it('steps that stay keep their answers, and one save changes everything or nothing', async () => {
    const { routines } = world.data
    const morning = await routine([{ title: 'Stretch' }, { title: 'Shower' }])
    await morning.mark(1, 'done')
    const [stretch, shower] = morning.all
    const next = [
      { id: shower?.id, title: 'Cold shower' },
      { title: 'Breakfast' },
      { id: stretch?.id, title: 'Stretch' },
    ]
    await expect(routines.update(morning.id, { name: ' ' }, next)).rejects.toThrow('name')
    await expect(routines.update(morning.id, { name: 'Dawn' }, [])).rejects.toThrow('one step')
    expect(await routines.get(morning.id)).toMatchObject({ routine: { name: 'Morning' } })
    await routines.update(morning.id, { name: 'Dawn' }, next)
    expect(await routines.get(morning.id)).toMatchObject({
      routine: { name: 'Dawn' },
      steps: [
        { title: 'Cold shower', state: 'done' },
        { title: 'Breakfast', state: 'open' },
        { title: 'Stretch', state: 'open' },
      ],
    })
  })

  it('keeps the step of a habit in the trash, for when the habit comes back', async () => {
    const run = await addHabit('Run')
    const morning = await routine([{ habitId: run }, { title: 'Stretch' }])
    await world.data.habits.trash(run)
    const [, stretch] = morning.all
    await world.data.routines.update(morning.id, {}, [{ id: stretch?.id, title: 'Stretch more' }])
    await world.data.trash.restore('habits', run)
    expect((await morning.now()).map(({ title }) => title).sort()).toEqual(['Run', 'Stretch more'])
  })

  it('keeps the order the user chose', async () => {
    const a = await routine([{ title: 'One' }], { name: 'A' })
    const b = await routine([{ title: 'One' }], { name: 'B' })
    await world.data.routines.setOrder([b.id, a.id])
    const names = (await world.data.routines.list()).map((each) => each.routine.name)
    expect(names).toEqual(['B', 'A'])
  })

  it('comes back from the trash with its steps and answers', async () => {
    const morning = await routine([{ title: 'Stretch' }, { title: 'Shower' }])
    await morning.mark(0, 'done')
    await world.data.routines.trash(morning.id)
    expect(await world.data.routines.list()).toEqual([])
    expect(await world.data.trash.list()).toMatchObject([{ table: 'routines', name: 'Morning' }])
    await world.data.trash.restore('routines', morning.id)
    expect(await morning.states()).toEqual(['done', 'open'])
  })
})

it('a routine asked for some times a week knows how often it was complete', async () => {
  world.clock.now = '2026-12-21T04:00:00Z'
  const early = await addHabit('Early')
  const morning = await routine([{ habitId: early }], {
    schedule: { type: 'weekly', timesPerPeriod: 2 },
  })
  await morning.mark(0, 'done')
  world.clock.now = `${TODAY}T04:00:00Z`
  const period = async () => (await world.data.day(TODAY)).routines[0]?.period
  expect(await period()).toEqual({ unit: 'week', done: 1, target: 2 })
  // Ticked on Today, without opening the routine.
  await world.data.habits.tick(early, YESTERDAY)
  expect(await period()).toMatchObject({ done: 2 })
  // A step added now doesn't undo Monday, which was completed in the routine itself.
  const steps = morning.all.map(({ id }) => ({ id, habitId: early }))
  await world.data.routines.update(morning.id, {}, [...steps, { title: 'Stretch' }])
  expect(await period()).toMatchObject({ done: 1 })
})

it('a day with only a routine is not an empty day', async () => {
  expect((await world.data.day(TODAY)).anything).toBe(false)
  await routine([{ title: 'Stretch' }], { schedule: { type: 'weekdays', weekdays: [0] } })
  expect(await world.data.day(TODAY)).toMatchObject({ routines: [], anything: true })
})

describe('reminders', () => {
  const planned = async () => {
    const { now, timeZone } = world.clock
    const moment = { now: new Date(now), timeZone, snoozes: [] }
    return planReminders(await world.data.reminders(), moment)
      .filter(({ kind }) => kind !== 'follow_up')
      .flatMap(({ parts }) => parts)
      .filter(({ type, day }) => day === TODAY && ['habit', 'routine', 'general'].includes(type))
      .map(({ time, names }) => `${time} ${names.join()}`)
  }

  it('come from the routine instead of its habits, until it is complete or gone', async () => {
    const pray = await addHabit('Pray', { times: [{ time: '06:00' }] })
    await addHabit('Read', { times: [{ time: '08:00' }] })
    const morning = await routine([{ habitId: pray }, { title: 'Stretch' }], { time: '07:00' })
    expect(await planned()).toEqual(['07:00 Morning', '08:00 Read'])
    await morning.mark(0, 'skipped')
    expect(await planned()).toEqual(['07:00 Morning', '08:00 Read'])
    await morning.mark(1, 'done')
    expect(await planned()).toEqual(['08:00 Read'])
    await morning.mark(1, 'open')
    await world.data.routines.update(morning.id, {
      schedule: { type: 'weekdays', weekdays: [0] },
    })
    expect(await planned()).toEqual(['06:00 Pray', '08:00 Read'])
    await world.data.routines.update(morning.id, { schedule: daily })
    await world.data.routines.trash(morning.id)
    expect(await planned()).toEqual(['06:00 Pray', '08:00 Read'])
  })

  it('stay with the habits when the routine has no time', async () => {
    const pray = await addHabit('Pray', { times: [{ time: '06:00' }] })
    const morning = await routine([{ habitId: pray }])
    expect(await planned()).toEqual(['06:00 Pray'])
    await world.data.routines.update(morning.id, { time: '07:00' })
    expect(await planned()).toEqual(['07:00 Morning'])
  })
})
