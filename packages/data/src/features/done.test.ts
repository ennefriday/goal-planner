import { afterEach, beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import { doneIn } from './done'

const MONDAY = '2026-12-21'
const TUESDAY = '2026-12-22'
const WEEK = { start: MONDAY, end: '2026-12-27' }
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${MONDAY}T08:00:00Z`)
})
afterEach(() => world.data.close())

const done = async (period = WEEK) =>
  (await doneIn(world.store, period)).map(({ kind, day, id }) => [kind, day, id])

it('counts habit days, finished tasks and routines, each on its own day', async () => {
  const { data, clock } = world
  const habit = await data.habits.create({ name: 'Read', schedule: daily })
  const task = await data.tasks.create({ title: 'Call home' })
  await data.tasks.create({ title: 'Still open' })
  const routine = await data.routines.create({ name: 'Morning' }, [
    { title: 'Stretch' },
    { habitId: habit },
  ])
  const steps = (await data.routines.get(routine))?.steps ?? []
  await data.habits.tick(habit)
  await data.routines.markStep(routine, steps[0]?.id ?? '', 'done')
  clock.now = `${TUESDAY}T08:00:00Z`
  await data.tasks.complete(task)
  expect(await done()).toEqual([
    ['habit', MONDAY, habit],
    ['routine', MONDAY, routine],
    ['task', TUESDAY, task],
  ])
  expect(await done({ start: TUESDAY, end: TUESDAY })).toEqual([['task', TUESDAY, task]])
})

it('leaves out what was started, taken back or put in the trash', async () => {
  const { data } = world
  const water = await data.habits.create({
    name: 'Water',
    kind: 'amount',
    targetAmount: 8,
    schedule: daily,
  })
  await data.habits.setAmount(water, 3)
  const read = await data.habits.create({ name: 'Read', schedule: daily })
  await data.habits.tick(read)
  await data.habits.untick(read)
  const old = await data.habits.create({ name: 'Old', schedule: daily })
  await data.habits.tick(old)
  await data.habits.trash(old)
  const task = await data.tasks.create({ title: 'Gone' })
  await data.tasks.complete(task)
  await data.tasks.trash(task)
  expect(await done()).toEqual([])
})

it('leaves a routine of habits alone out, because its habits are counted', async () => {
  const { data } = world
  const habit = await data.habits.create({ name: 'Read', schedule: daily })
  const routine = await data.routines.create({ name: 'Evening' }, [{ habitId: habit }])
  const [step] = (await data.routines.get(routine))?.steps ?? []
  await data.routines.markStep(routine, step?.id ?? '', 'done')
  expect(await done()).toEqual([['habit', MONDAY, habit]])
})

it('keeps an archived habit, and names the area of the goal it belongs to', async () => {
  const { data } = world
  const goal = await data.goals.create({ title: 'Run far' })
  const habit = await data.habits.create({
    name: 'Run',
    schedule: daily,
    parent: { type: 'goals', id: goal },
  })
  await data.habits.tick(habit)
  await data.habits.archive(habit)
  expect(await doneIn(world.store, WEEK)).toMatchObject([
    { kind: 'habit', id: habit, goal: { id: goal }, area: null },
  ])
})
