import type { Over } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeServer, TestDevice } from '../testing/harness'

let device: TestDevice
let today: string
let told: Promise<Over[]>[]

beforeEach(async () => {
  const server = fakeServer()
  device = await TestDevice.start(server, await server.newUser())
  today = await device.data.today()
  told = []
  device.sync.onSent((changes) => void told.push(device.data.stoppedBy(changes)))
})

/** What another phone is told once this was sent. */
async function after(work: () => Promise<unknown>): Promise<Over[]> {
  await device.settle()
  told.length = 0
  await work()
  await device.settle()
  return (await Promise.all(told)).flat()
}
const daily = { type: 'daily' } as const

describe('what is over once it was sent', () => {
  it('a habit ticked for a day, and not one that was unticked', async () => {
    const { habits } = device.data
    const id = await habits.create({ name: 'Pray', schedule: daily, times: [{ time: '06:00' }] })
    expect(await after(() => habits.tick(id))).toEqual([{ type: 'habit', id, day: today }])
    expect(await after(() => habits.untick(id))).toEqual([])
  })

  it('a routine with its last step, and the habit in it', async () => {
    const { habits, routines } = device.data
    const habitId = await habits.create({
      name: 'Pray',
      schedule: daily,
      times: [{ time: '06:00' }],
    })
    const id = await routines.create({ name: 'Rise', time: '06:00' }, [
      { habitId },
      { title: 'Tea' },
    ])
    const [first, second] = (await routines.get(id))?.steps ?? []
    const day = today
    expect(await after(() => routines.markStep(id, first?.id ?? '', 'done'))).toEqual([
      { type: 'habit', id: habitId, day },
    ])
    expect(await after(() => routines.markStep(id, second?.id ?? '', 'done'))).toEqual([
      { type: 'routine', id, day },
    ])
  })

  it('a task done, cancelled or deleted, with the morning it was in', async () => {
    const { tasks } = device.data
    const make = (title: string) => tasks.create({ title, dueDate: today })
    const [milk, call, fly] = [await make('Milk'), await make('Call'), await make('Fly')]
    expect(await after(() => tasks.complete(milk))).toEqual([{ type: 'task', id: milk }])
    expect(await after(() => tasks.cancel(call))).toEqual([{ type: 'task', id: call }])
    expect(await after(() => tasks.trash(fly))).toEqual([
      { type: 'task', id: fly },
      { type: 'morning', day: today },
    ])
  })

  it('an evening check-in, and not a morning one', async () => {
    const { checkIns } = device.data
    expect(await after(() => checkIns.saveMorning({ topTaskIds: [] }))).toEqual([])
    expect(await after(() => checkIns.saveEvening({ mood: 4 }))).toEqual([
      { type: 'evening', day: today },
    ])
  })

  it('a goal put on hold, with the milestones under it', async () => {
    const { goals, plans, milestones } = device.data
    const goalId = await goals.create({ title: 'Run', targetDate: today })
    const goal = { type: 'goals', id: goalId } as const
    const planId = await plans.create({ title: 'Train', parent: goal })
    const own = await milestones.create({ title: '5 km', parent: goal, dueDate: today })
    const inPlan = await milestones.create({
      title: 'Shoes',
      dueDate: today,
      parent: { type: 'plans', id: planId },
    })
    expect(await after(() => goals.setStatus(goalId, 'on_hold'))).toEqual([
      { type: 'goal', id: goalId },
      { type: 'milestone', id: own },
      { type: 'milestone', id: inPlan },
    ])
  })

  it('a deleted habit, for good', async () => {
    const { habits } = device.data
    const id = await habits.create({ name: 'Pray', schedule: daily, times: [{ time: '06:00' }] })
    await habits.create({ name: 'Read', schedule: daily })
    const over = await after(() => habits.trash(id))
    expect(over[0]).toEqual({ type: 'habit', id })
    // Read is still open today.
    expect(over).not.toContainEqual({ type: 'general', day: today })
  })
})

it('new, renamed or reordered things say nothing', async () => {
  const { habits, tasks, goals } = device.data
  expect(
    await after(async () => {
      await habits.create({ name: 'Read', schedule: daily })
      await tasks.create({ title: 'Milk', dueDate: null })
      await goals.create({ title: 'Run' })
    }),
  ).toEqual([])
  const [goal] = await goals.list()
  expect(await after(() => goals.update(goal?.goal.id ?? '', { title: 'Run far' }))).toEqual([])
})
