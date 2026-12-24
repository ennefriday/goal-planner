import type { Day } from '@goalwren/domain'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import type { CalendarItem } from './calendar'

const MONDAY = '2026-12-21'
const WEDNESDAY = '2026-12-23'
const FRIDAY = '2026-12-25'
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
const at = (day: Day) => {
  world.clock.now = `${day}T08:00:00Z`
}
beforeEach(async () => {
  world = await offlineData(`${MONDAY}T08:00:00Z`)
  // What is made first comes first.
  world.clock.runs = true
})
afterEach(() => world.data.close())

const nameOf = (item: CalendarItem) => {
  if (item.kind === 'task') return item.task.title
  if (item.kind === 'habit') return item.habit.name
  if (item.kind === 'routine') return item.routine.name
  return item.kind === 'goal' ? item.goal.title : item.milestone.title
}
const open = async (day: Day) => {
  const [found] = await world.data.calendar.days({ start: day, end: day })
  if (!found) throw new Error('no day')
  return { ...found, names: found.items.map(nameOf), later: found.ahead.map(nameOf) }
}
const glance = async (day: Day) => {
  const [found] = await world.data.calendar.overview({ start: day, end: day })
  if (!found) throw new Error('no day')
  return found
}

describe('a day', () => {
  it('has what is on it: with a time first, in order, then the rest', async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Shop open', targetDate: MONDAY })
    await data.milestones.create({
      title: 'Shelves full',
      dueDate: MONDAY,
      parent: { type: 'goals', id: goal },
    })
    await data.tasks.create({ title: 'Buy tape', dueDate: MONDAY })
    await data.tasks.create({ title: 'Call the bank', dueDate: MONDAY, dueTime: '14:00' })
    await data.tasks.create({ title: 'No date' })
    await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.create({ name: 'Run', schedule: daily, times: [{ time: '06:00' }] })
    await data.routines.create({ name: 'Morning', time: '07:00' }, [{ title: 'Stretch' }])
    expect((await open(MONDAY)).names).toEqual([
      'Run',
      'Morning',
      'Call the bank',
      'Shop open',
      'Shelves full',
      'Buy tape',
      'Read',
    ])
  })

  it('shows a task on its date also once it is done, and one without a date on the day it was done', async () => {
    const { data } = world
    const late = await data.tasks.create({ title: 'Due today', dueDate: MONDAY })
    const free = await data.tasks.create({ title: 'Whenever' })
    const never = await data.tasks.create({ title: 'Not any more', dueDate: MONDAY })
    await data.tasks.cancel(never)
    at(WEDNESDAY)
    await data.tasks.complete(late)
    await data.tasks.complete(free)
    expect((await open(MONDAY)).names).toEqual(['Due today'])
    expect((await open(WEDNESDAY)).names).toEqual(['Whenever'])
  })

  it('keeps the habits of a day ahead apart, and shows them for a year', async () => {
    const { data } = world
    await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.create({ name: 'Swim', schedule: { type: 'weekly', timesPerPeriod: 2 } })
    await data.routines.create({ name: 'Evening', time: '21:00' }, [{ title: 'Tidy up' }])
    await data.tasks.create({ title: 'Pack', dueDate: FRIDAY })
    expect(await open(FRIDAY)).toMatchObject({ names: ['Pack'], later: ['Evening', 'Read'] })
    expect((await open('2027-12-21')).later).toEqual(['Evening', 'Read'])
    expect((await open('2027-12-22')).later).toEqual([])
    expect((await glance(FRIDAY)).habitsAhead).toBe(1)
    expect((await glance('2027-12-22')).habitsAhead).toBe(0)
  })

  it('has a paused habit only on the days it is not paused', async () => {
    const { data } = world
    const id = await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.pause(id, WEDNESDAY)
    expect((await open('2026-12-22')).later).toEqual([])
    expect((await open('2026-12-24')).later).toEqual(['Read'])
  })

  it('lets a habit be ticked today and the two days before, but not once it is archived', async () => {
    const { data } = world
    const read = await data.habits.create({ name: 'Read', schedule: daily })
    const swim = { type: 'weekly', timesPerPeriod: 2 } as const
    await data.habits.create({ name: 'Swim', schedule: swim })
    await data.habits.tick(read)
    at(WEDNESDAY)
    expect((await open(MONDAY)).items).toMatchObject([
      { canTick: true, state: 'done' },
      { canTick: true, state: 'open', period: { done: 0, target: 2 } },
    ])
    at('2026-12-24')
    // Longer ago, a habit of so many times a week was not planned for the very day.
    expect((await open(MONDAY)).items).toMatchObject([
      { canTick: false, state: 'done', period: null },
    ])
    await data.habits.archive(read)
    expect((await open(WEDNESDAY)).items).toMatchObject([
      { habit: { name: 'Read' }, canTick: false },
      { habit: { name: 'Swim' }, canTick: true },
    ])
    expect((await open('2026-12-24')).names).toEqual(['Swim'])
  })

  it('has a routine longer ago only if it was run', async () => {
    const { data } = world
    const id = await data.routines.create({ name: 'Morning' }, [{ title: 'Stretch' }])
    const [step] = (await data.routines.get(id))?.steps ?? []
    await data.routines.markStep(id, step?.id ?? '', 'done')
    at('2026-12-26')
    expect((await open(MONDAY)).items).toMatchObject([{ complete: true, canRun: false }])
    expect((await open('2026-12-22')).items).toEqual([])
    expect((await open('2026-12-24')).items).toMatchObject([{ complete: false, canRun: true }])
  })

  it('leaves out what is in the trash or cancelled, and brings the check-in along', async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Old goal', targetDate: MONDAY })
    await data.goals.setStatus(goal, 'cancelled')
    const other = await data.goals.create({ title: 'Archived', targetDate: MONDAY })
    await data.goals.archive(other)
    const task = await data.tasks.create({ title: 'Gone', dueDate: MONDAY })
    await data.tasks.trash(task)
    const milestone = await data.milestones.create({ title: 'Off', dueDate: MONDAY })
    await data.milestones.setStatus(milestone, 'cancelled')
    await data.checkIns.saveEvening({ mood: 4, win: 'Slept well' })
    expect(await open(MONDAY)).toMatchObject({ names: [], checkIn: { mood: 4 } })
    expect((await glance(MONDAY)).due).toEqual({ tasks: 0, milestones: 0, goals: 0 })
  })
})

describe('a month at a glance', () => {
  it('counts habits by the schedule that applied then', async () => {
    const { data } = world
    const read = await data.habits.create({ name: 'Read', schedule: daily })
    await data.habits.create({ name: 'Run', schedule: daily })
    await data.habits.tick(read)
    at(WEDNESDAY)
    // From now on only on Fridays.
    await data.habits.changeSchedule(read, { schedule: { type: 'weekdays', weekdays: [5] } })
    const days = await data.calendar.overview({ start: '2026-12-20', end: '2026-12-26' })
    expect(days.map(({ done, planned }) => `${done}/${planned}`)).toEqual([
      '0/0',
      '1/2',
      '0/2',
      '0/1',
      '0/0',
      '0/0',
      '0/0',
    ])
    expect(days.map(({ shade }) => shade)).toEqual([null, 1, 0, null, null, null, null])
    expect(days.map(({ habitsAhead }) => habitsAhead)).toEqual([0, 0, 0, 0, 1, 2, 1])
  })

  it('keeps an archived habit in the days before, and never calls the day it was archived missed', async () => {
    const { data } = world
    const read = await data.habits.create({ name: 'Read', schedule: daily })
    at(WEDNESDAY)
    await data.habits.archive(read)
    at(FRIDAY)
    const days = await data.calendar.overview({ start: MONDAY, end: FRIDAY })
    expect(days.map(({ planned }) => planned)).toEqual([1, 1, 0, 0, 0])
  })

  it('has marks in the colours of what is still due, for today and later', async () => {
    const { data } = world
    const health = await data.categories.create({ name: 'Body', color: 'health', icon: 'shapes' })
    const goal = await data.goals.create({
      title: 'Marathon',
      categoryId: health,
      targetDate: WEDNESDAY,
    })
    await data.milestones.create({
      title: 'Half',
      dueDate: WEDNESDAY,
      parent: { type: 'goals', id: goal },
    })
    for (const title of ['One', 'Two']) await data.tasks.create({ title, dueDate: WEDNESDAY })
    const done = await data.tasks.create({ title: 'Done', dueDate: WEDNESDAY })
    await data.tasks.complete(done)
    const found = await glance(WEDNESDAY)
    expect(found.marks.map((area) => area?.color ?? null)).toEqual(['health', 'health', null])
    expect(found.due).toEqual({ tasks: 2, milestones: 1, goals: 1 })
    at('2026-12-24')
    expect(await glance(WEDNESDAY)).toMatchObject({ marks: [], due: { tasks: 2 } })
  })

  it('follows a day that ends late', async () => {
    const { data, clock } = world
    await data.profile.update({ dayEndsAt: 180 })
    await data.habits.create({ name: 'Read', schedule: daily })
    // Two at night in Lagos, still Monday.
    clock.now = '2026-12-22T01:00:00Z'
    expect((await open(MONDAY)).items).toMatchObject([{ canTick: true }])
    expect((await open('2026-12-22')).later).toEqual(['Read'])
  })
})
