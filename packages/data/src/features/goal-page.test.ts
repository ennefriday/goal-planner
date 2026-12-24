import { addDays } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import { arrangeGoals, type GoalChoice } from './goal-list'

const TODAY = '2026-12-23'
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
  world.clock.runs = true
})
const under = <T extends 'goals' | 'plans' | 'milestones'>(type: T, id: string) => ({ type, id })
const wrong = (field: string, message: string) => ({
  name: 'InputError',
  message,
  fields: { [field]: message },
})

it('a copy keeps the order of everything, though all of it is made in one moment', async () => {
  const { data, clock } = world
  const goal = await data.goals.create({ title: 'Goal' })
  const names = ['one', 'two', 'three', 'four', 'five', 'six']
  for (const [n, title] of names.entries()) {
    clock.now = `${TODAY}T12:00:0${n}Z`
    await data.tasks.create({ title, parent: under('goals', goal) })
    await data.milestones.create({ title, parent: under('goals', goal) })
  }
  const copy = await data.goals.duplicate(goal)
  const tasks = await data.tasks.list(under('goals', copy))
  expect(tasks.map(({ task }) => task.title)).toEqual(names)
  const milestones = await data.milestones.list(under('goals', copy))
  expect(milestones.map(({ milestone }) => milestone.title)).toEqual(names)
})

describe('what a goal must hold to', () => {
  it('the deadline is not before the start, also when only one of them changes', async () => {
    const { goals } = world.data
    const refused = wrong('targetDate', 'The deadline is before the start')
    const dates = { startDate: TODAY, targetDate: addDays(TODAY, -1) }
    await expect(goals.create({ title: 'Goal', ...dates })).rejects.toMatchObject(refused)
    const goal = await goals.create({ title: 'Goal', startDate: TODAY, targetDate: TODAY })
    await expect(goals.update(goal, { targetDate: addDays(TODAY, -1) })).rejects.toMatchObject(
      refused,
    )
    await expect(goals.update(goal, { startDate: addDays(TODAY, 1) })).rejects.toMatchObject(
      refused,
    )
    await goals.update(goal, { startDate: addDays(TODAY, 1), targetDate: null })
  })

  it('an older mistake with dates does not stop a new name', async () => {
    const { data, store } = world
    const goal = await data.goals.create({ title: 'Goal', startDate: TODAY })
    await store.db.goals.update(goal, { targetDate: '2026-01-01' })
    await data.goals.update(goal, { title: 'New name' })
    expect((await data.goals.get(goal))?.goal.title).toBe('New name')
  })

  it('a number goal has a target that differs from its start', async () => {
    const { goals } = world.data
    const number = { title: 'Goal', progressMode: 'number' as const }
    await expect(goals.create(number)).rejects.toMatchObject(
      wrong('numberTarget', 'Enter a number'),
    )
    await expect(goals.create({ ...number, numberTarget: 0 })).rejects.toMatchObject(
      wrong('numberTarget', 'The target is the same as the start'),
    )
    const goal = await goals.create({ title: 'Goal' })
    await expect(goals.update(goal, { progressMode: 'number' })).rejects.toThrow('Enter a number')
    await goals.update(goal, { progressMode: 'number', numberStart: 90, numberTarget: 75 })
    expect((await goals.get(goal))?.measure).toEqual({
      mode: 'number',
      start: 90,
      target: 75,
      current: null,
    })
  })
})

describe('a goal and its habits', () => {
  const build = async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Goal' })
    const add = (name: string) =>
      data.habits.create({ name, schedule: { type: 'daily' }, parent: under('goals', goal) })
    const [runs, rests, until, ended] = [
      await add('Runs'),
      await add('Rests'),
      await add('Rests until'),
      await add('Ended'),
    ]
    await data.habits.pause(rests)
    await data.habits.pause(until, addDays(TODAY, 5))
    await data.habits.end(ended)
    const status = async (id: string) =>
      (await data.habits.list()).find(({ habit }) => habit.id === id)?.status
    return { goal, runs, rests, until, ended, status }
  }

  it('hold pauses only the running ones, and undoing it resumes only those', async () => {
    const { goals } = world.data
    const { goal, runs, rests, until, status } = await build()
    const paused = await goals.setStatus(goal, 'on_hold', { pauseHabits: true })
    expect(paused).toEqual([runs])
    expect(await status(runs)).toBe('paused')
    await goals.setStatus(goal, 'not_started', { resumeHabits: paused })
    expect([await status(runs), await status(rests), await status(until)]).toEqual([
      'active',
      'paused',
      'paused',
    ])
    expect((await goals.get(goal))?.goal.status).toBe('not_started')
  })

  it('leaves habits alone unless asked, and resume can wake all of them', async () => {
    const { goals } = world.data
    const { goal, runs, rests, until, ended, status } = await build()
    expect(await goals.setStatus(goal, 'on_hold')).toEqual([])
    expect(await status(runs)).toBe('active')
    const woken = await goals.setStatus(goal, 'in_progress', { resumeHabits: true })
    expect(woken.toSorted()).toEqual([rests, until].toSorted())
    expect([await status(rests), await status(until), await status(ended)]).toEqual([
      'active',
      'active',
      'ended',
    ])
  })
})

describe('updates', () => {
  it('a removed one can come back, and a hand-set percentage starts the goal', async () => {
    const { goals } = world.data
    const goal = await goals.create({ title: 'Save', progressMode: 'number', numberTarget: 100 })
    const update = await goals.addUpdate(goal, { value: 40 })
    await goals.removeUpdate(update)
    expect((await goals.get(goal))?.progress).toBe(0)
    await goals.restoreUpdate(update)
    expect((await goals.get(goal))?.progress).toBe(40)

    const byHand = await goals.create({ title: 'Learn', progressMode: 'manual' })
    await goals.update(byHand, { manualProgress: 0 })
    expect((await goals.get(byHand))?.goal.status).toBe('not_started')
    await goals.update(byHand, { manualProgress: 30 })
    expect(await goals.get(byHand)).toMatchObject({ goal: { status: 'in_progress' }, progress: 30 })
  })
})

describe('details', () => {
  it('brings the next three things, the linked habits and the counts', async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Goal' })
    const plan = await data.plans.create({ title: 'Plan', parent: under('goals', goal) })
    const milestone = await data.milestones.create({
      title: 'First 5 km',
      parent: under('plans', plan),
      dueDate: '2026-12-30',
    })
    const loose = await data.tasks.create({ title: 'Loose', parent: under('goals', goal) })
    await data.tasks.addChecklistItem(loose, { title: 'One', done: true })
    await data.tasks.addChecklistItem(loose, { title: 'Two' })
    await data.tasks.create({ title: 'Shoes', parent: under('goals', goal), dueDate: TODAY })
    await data.tasks.create({ title: 'Later', parent: under('goals', goal) })
    await data.tasks.trash(
      await data.tasks.create({ title: 'Gone', parent: under('goals', goal), dueDate: TODAY }),
    )
    const habit = await data.habits.create({
      name: 'Run',
      schedule: { type: 'daily' },
      parent: under('milestones', milestone),
    })
    await data.habits.create({ name: 'Elsewhere', schedule: { type: 'daily' } })
    const details = await data.goals.details(goal)
    expect(details?.next).toMatchObject([
      { type: 'task', item: { task: { title: 'Shoes' }, goal: { id: goal } } },
      { type: 'milestone', item: { milestone: { title: 'First 5 km' }, progress: 0 } },
      { type: 'task', item: { task: { title: 'Loose' }, checklist: { done: 1, total: 2 } } },
    ])
    expect(details?.habits.map((item) => item.habit.id)).toEqual([habit])
    expect(details?.counts).toEqual({ plans: 1, milestones: 1, tasks: 3, habits: 1 })
    expect(details?.timeline).toEqual([{ day: TODAY, percent: 0 }])
    expect(await data.goals.details('nothing')).toBeNull()
  })

  it('follows what changes under the goal', async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Goal' })
    const seen: (number | null | undefined)[] = []
    const watching = data
      .watch(() => data.goals.details(goal))
      .subscribe({ next: (details) => seen.push(details?.progress) })
    await expect.poll(() => seen.at(-1)).toBeNull()
    const task = await data.tasks.create({ title: 'Task', parent: under('goals', goal) })
    await expect.poll(() => seen.at(-1)).toBe(0)
    await data.tasks.complete(task)
    await expect.poll(() => seen.at(-1)).toBe(100)
    watching.unsubscribe()
  })
})

describe('the list', () => {
  const NONE: GoalChoice = { status: 'all', areaId: null, sort: 'own' }
  const listed = async (choice: Partial<GoalChoice> = {}) => {
    const { goals } = world.data
    const all = [...(await goals.list()), ...(await goals.list({ archived: true }))]
    return arrangeGoals(all, { ...NONE, ...choice }).map(({ goal }) => goal.title)
  }

  it('keeps the places of goals a filter hides when the others are moved', async () => {
    const { goals } = world.data
    const ids: string[] = []
    for (const title of ['A', 'B', 'C', 'D']) {
      ids.push(await goals.create({ title }))
      world.clock.now = new Date(Date.parse(world.clock.now) + 1000).toISOString()
    }
    const [a = '', , , d = ''] = ids
    await goals.setOrder([d, a])
    expect(await listed()).toEqual(['D', 'B', 'C', 'A'])
    await goals.create({ title: 'E' })
    expect(await listed()).toEqual(['D', 'B', 'C', 'A', 'E'])
  })

  it('filters and sorts', async () => {
    const { data, clock } = world
    const areaId = await data.categories.create({ name: 'Body', icon: 'user', color: 'health' })
    const add = async (title: string, more: object = {}) => {
      clock.now = new Date(Date.parse(clock.now) + 1000).toISOString()
      return data.goals.create({ title, progressMode: 'manual', ...more })
    }
    await add('Half', { manualProgress: 50, targetDate: '2027-03-01' })
    await add('Soon', { manualProgress: 10, targetDate: '2027-01-01', categoryId: areaId })
    const over = await add('Over', { manualProgress: 100, targetDate: '2026-01-01' })
    await data.goals.setStatus(over, 'completed')
    const steps = await add('Empty', { progressMode: 'steps' })
    await data.goals.archive(await add('Old', { categoryId: areaId }))

    expect(await listed()).toEqual(['Half', 'Soon', 'Over', 'Empty'])
    expect(await listed({ sort: 'deadline' })).toEqual(['Soon', 'Half', 'Empty', 'Over'])
    expect(await listed({ sort: 'progress' })).toEqual(['Over', 'Half', 'Soon', 'Empty'])
    expect(await listed({ sort: 'newest' })).toEqual(['Empty', 'Over', 'Soon', 'Half'])
    expect(await listed({ status: 'completed' })).toEqual(['Over'])
    expect(await listed({ status: 'archived' })).toEqual(['Old'])
    expect(await listed({ areaId })).toEqual(['Soon'])
    await data.goals.trash(steps)
    expect(await listed({ sort: 'newest' })).toEqual(['Over', 'Soon', 'Half'])
  })
})

it("history says which of the user's days it was", async () => {
  const { data, clock } = world
  await data.profile.update({ dayEndsAt: 180 })
  clock.now = '2026-12-24T01:00:00Z'
  const goal = await data.goals.create({ title: 'Goal' })
  expect(await data.activity.list({ goalId: goal })).toMatchObject([{ day: '2026-12-23' }])
})
