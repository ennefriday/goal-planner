import { addDays } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23'
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
})
const progress = async (id: string) => (await world.data.goals.get(id))?.progress
const under = <T extends 'goals' | 'plans' | 'milestones'>(type: T, id: string) => ({ type, id })

describe('progress', () => {
  it('follows the example in DOMAIN-RULES.md', async () => {
    const { goals, milestones, tasks } = world.data
    const goal = await goals.create({ title: 'Pass the exams' })
    expect(await progress(goal)).toBeNull()
    const add = async (
      parent: { type: 'goals' | 'milestones'; id: string },
      total: number,
      done: number,
    ) => {
      for (let n = 0; n < total; n++) {
        const id = await tasks.create({ title: `Task ${n}`, parent })
        if (n < done) await tasks.complete(id)
      }
    }
    const maths = await milestones.create({ title: 'Mathematics', parent: under('goals', goal) })
    const physics = await milestones.create({ title: 'Physics', parent: under('goals', goal) })
    await add(under('milestones', maths), 10, 6)
    await add(under('milestones', physics), 8, 0)
    await add(under('goals', goal), 2, 1)
    expect(await progress(goal)).toBe(37)
    expect((await milestones.get(maths))?.progress).toBe(60)
  })

  it('keeps one value a day, only when it changed, and ends with today', async () => {
    const { goals } = world.data
    const goal = await goals.create({
      title: 'Save',
      progressMode: 'number',
      numberStart: 0,
      numberTarget: 100,
    })
    world.clock.now = '2026-12-24T11:00:00Z'
    await goals.addUpdate(goal, { value: 20 })
    const slip = await goals.addUpdate(goal, { value: 90 })
    await goals.removeUpdate(slip)
    world.clock.now = '2026-12-26T11:00:00Z'
    await goals.update(goal, { title: 'Save more' })
    expect(await goals.timeline(goal)).toEqual([
      { day: '2026-12-23', percent: 0 },
      { day: '2026-12-24', percent: 20 },
      { day: '2026-12-26', percent: 20 },
    ])
    expect(await world.store.db.goal_progress_days.count()).toBe(2)
  })

  it('moving a task updates both goals', async () => {
    const { goals, tasks } = world.data
    const [one, two] = [await goals.create({ title: 'One' }), await goals.create({ title: 'Two' })]
    const task = await tasks.create({ title: 'Task', parent: under('goals', one) })
    await tasks.create({ title: 'Other', parent: under('goals', one) })
    await tasks.complete(task)
    expect([await progress(one), await progress(two)]).toEqual([50, null])
    await tasks.update(task, { parent: under('goals', two) })
    expect([await progress(one), await progress(two)]).toEqual([0, 100])
    const kept = await world.store.db.goal_progress_days.toArray()
    expect(kept.map((row) => [row.goalId, row.percent])).toEqual(
      expect.arrayContaining([
        [one, 0],
        [two, 100],
      ]),
    )
  })
})

describe('status', () => {
  it('starts when the first step or habit under it is done, but not while on hold', async () => {
    const { data } = world
    const statusOf = async (id: string) => (await data.goals.get(id))?.goal.status
    const goal = await data.goals.create({ title: 'Goal' })
    const plan = await data.plans.create({ title: 'Plan', parent: under('goals', goal) })
    const habit = await data.habits.create({
      name: 'Habit',
      schedule: { type: 'daily' },
      parent: under('plans', plan),
    })
    await data.habits.tick(habit)
    expect(await statusOf(goal)).toBe('in_progress')
    await data.goals.setStatus(goal, 'on_hold', { pauseHabits: true })
    expect((await data.habits.get(habit))?.habit.status).toBe('paused')
    await data.tasks.complete(await data.tasks.create({ title: 'T', parent: under('goals', goal) }))
    expect(await statusOf(goal)).toBe('on_hold')
  })

  it('the automatic start is dated so that any edit by a person wins', async () => {
    const { data, clock } = world
    const goal = await data.goals.create({ title: 'Goal' })
    const task = await data.tasks.create({ title: 'Task', parent: under('goals', goal) })
    await world.store.db.outbox.clear()
    clock.now = '2026-12-23T15:00:00Z'
    await data.tasks.complete(task)
    const entries = await world.store.db.outbox.toArray()
    expect(entries.find((entry) => entry.table === 'goals')?.change).toMatchObject({
      edited_at: '2026-12-23T11:00:00.000Z',
      fields: { status: 'in_progress', completed_at: null },
    })
  })
})

describe('trash', () => {
  const build = async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Goal' })
    const plan = await data.plans.create({ title: 'Plan', parent: under('goals', goal) })
    const milestone = await data.milestones.create({ title: 'M', parent: under('plans', plan) })
    const task = await data.tasks.create({ title: 'Task', parent: under('milestones', milestone) })
    const habit = await data.habits.create({
      name: 'Habit',
      schedule: { type: 'daily' },
      parent: { type: 'tasks', id: task },
    })
    return { goal, plan, milestone, task, habit }
  }

  it('leaves tasks and habits usable and linked, and restores everything', async () => {
    const { data, clock } = world
    const { goal, milestone, task, habit } = await build()
    const early = await data.milestones.create({ title: 'Early', parent: under('goals', goal) })
    await data.milestones.trash(early)
    clock.now = '2026-12-23T12:00:00Z'
    await data.goals.trash(goal)
    expect(await data.goals.list()).toEqual([])
    expect(await data.milestones.get(milestone)).toBeNull()
    await data.tasks.complete(task)
    await data.habits.tick(habit)
    await data.tasks.update(task, { title: 'Renamed' })
    expect(await data.trash.list()).toMatchObject([
      { table: 'goals', name: 'Goal', with: 2 },
      { table: 'milestones', name: 'Early', with: 0 },
    ])

    clock.now = '2026-12-24T12:00:00Z'
    await data.trash.restore('goals', goal)
    expect(await progress(goal)).toBe(100)
    expect((await data.habits.get(habit))?.goal?.id).toBe(goal)
    expect(await data.trash.list()).toMatchObject([{ name: 'Early', daysLeft: 29 }])
  })

  it('a list on screen follows what is deleted and restored', async () => {
    const { data } = world
    await data.goals.trash(await data.goals.create({ title: 'Goal' }))
    const task = await data.tasks.create({ title: 'Task' })
    const seen: string[][] = []
    const watching = data
      .watch(() => data.trash.list())
      .subscribe({ next: (items) => seen.push(items.map(({ name }) => name)) })
    await expect.poll(() => seen.at(-1)).toEqual(['Goal'])
    await data.tasks.trash(task)
    await expect.poll(() => seen.at(-1)?.toSorted()).toEqual(['Goal', 'Task'])
    await data.trash.restore('tasks', task)
    await expect.poll(() => seen.at(-1)).toEqual(['Goal'])
    watching.unsubscribe()
  })

  it('counts the days until an item is gone for good', async () => {
    const { data, clock } = world
    await data.tasks.trash(await data.tasks.create({ title: 'Task' }))
    const left = async (now: string) => {
      clock.now = now
      return (await data.trash.list())[0]?.daysLeft
    }
    const trashed = Date.parse(clock.now)
    const after = (days: number) => new Date(trashed + days * 86_400_000).toISOString()
    expect(await left(after(0))).toBe(30)
    expect(await left(after(0.5))).toBe(30)
    expect(await left(after(29.5))).toBe(1)
    expect(await left(after(31))).toBe(0)
    // A clock that was ahead at the time.
    expect(await left(after(-2))).toBe(30)
  })

  it('takes tasks and habits along when asked, and brings them back', async () => {
    const { data } = world
    const { goal, task, habit } = await build()
    await data.goals.trash(goal, { withItems: true })
    expect(await data.tasks.get(task)).toBeNull()
    expect(await data.habits.list()).toEqual([])
    await expect(data.tasks.complete(task)).rejects.toThrow('This item is in the trash')
    expect(await data.trash.list()).toMatchObject([{ table: 'goals', with: 4 }])
    await data.trash.restore('goals', goal)
    expect(await data.tasks.get(task)).not.toBeNull()
    expect(await data.habits.get(habit)).not.toBeNull()
  })

  it('refuses to link to something in the trash', async () => {
    const goal = await world.data.goals.create({ title: 'Goal' })
    await world.data.goals.trash(goal)
    const linked = world.data.tasks.create({ title: 'Task', parent: under('goals', goal) })
    await expect(linked).rejects.toThrow('This item is in the trash')
  })
})

it('duplicating copies the structure without what was done', async () => {
  const { data } = world
  const goal = await data.goals.create({
    title: 'Run 10 km',
    why: 'Health',
    targetDate: addDays(TODAY, 60),
  })
  const plan = await data.plans.create({ title: 'Plan', parent: under('goals', goal) })
  const milestone = await data.milestones.create({ title: '5 km', parent: under('plans', plan) })
  const task = await data.tasks.create({
    title: 'Buy shoes',
    parent: under('milestones', milestone),
    dueDate: addDays(TODAY, -3),
    dueTime: '10:00',
  })
  await data.tasks.addChecklistItem(task, { title: 'Measure feet', done: true })
  await data.tasks.complete(task)
  await data.tasks.cancel(await data.tasks.create({ title: 'No', parent: under('goals', goal) }))
  const habit = await data.habits.create({
    name: 'Run',
    kind: 'amount',
    unit: 'km',
    targetAmount: 3,
    schedule: { type: 'weekdays', weekdays: [2, 4] },
    times: [{ time: '06:00' }],
    parent: { type: 'tasks', id: task },
  })
  await data.habits.tick(habit)

  const copy = await data.goals.duplicate(goal)
  expect(await data.goals.get(copy)).toMatchObject({
    goal: { title: 'Run 10 km (copy)', why: 'Health', status: 'not_started' },
    progress: 0,
  })
  const [newPlan] = await data.plans.list(copy)
  const [newMilestone] = await data.milestones.list(under('plans', newPlan?.plan.id ?? ''))
  const newTasks = await data.tasks.list(under('milestones', newMilestone?.milestone.id ?? ''))
  expect(newTasks).toMatchObject([
    {
      goal: { id: copy },
      task: { title: 'Buy shoes', status: 'todo', dueDate: null, dueTime: null },
      checklist: { done: 0, total: 1 },
    },
  ])
  const newHabit = (await data.habits.list()).find((item) => item.goal?.id === copy)
  expect(newHabit).toMatchObject({
    habit: { taskId: newTasks[0]?.task.id },
    schedule: { type: 'weekdays', weekdays: [2, 4] },
    targetAmount: 3,
    times: [{ time: '06:00' }],
    streak: { current: 0 },
  })
  expect(await data.tasks.list(under('goals', copy))).toEqual([])
})

it('history keeps the name an item had, newest first', async () => {
  const { data, clock } = world
  const goal = await data.goals.create({ title: 'Goal' })
  const task = await data.tasks.create({ title: 'Old name', parent: under('goals', goal) })
  clock.now = `${TODAY}T12:00:00Z`
  await data.tasks.complete(task)
  await data.tasks.update(task, { title: 'New name' })
  const lines = await data.activity.list({ goalId: goal })
  expect(lines[0]).toMatchObject({ action: 'done', itemId: task, detail: { name: 'Old name' } })
  expect(lines).toHaveLength(3)
  expect(await data.activity.list({ itemId: task })).toHaveLength(2)
  expect(await data.activity.list(null, 1)).toHaveLength(1)
})

it('archived goals leave the list and come back', async () => {
  const { goals } = world.data
  const goal = await goals.create({ title: 'Goal' })
  await goals.archive(goal)
  expect(await goals.list()).toEqual([])
  expect(await goals.list({ archived: true })).toHaveLength(1)
  await goals.create({ title: 'In use' })
  expect(await goals.list({ archived: 'both' })).toHaveLength(2)
  await goals.unarchive(goal)
  expect(await goals.list()).toHaveLength(2)
})
