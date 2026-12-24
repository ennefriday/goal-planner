import { beforeEach, describe, expect, it } from 'vitest'
import type { StepNodes } from '../index'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23'
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
  world.clock.runs = true
})
const under = <T extends 'goals' | 'plans' | 'milestones'>(type: T, id: string) => ({ type, id })

/** A goal with a plan, a milestone in it and one beside it, and a task everywhere. */
async function build() {
  const { data } = world
  const area = await data.categories.create({ name: 'Body', icon: 'heart-pulse', color: 'health' })
  const goal = await data.goals.create({ title: 'Goal', categoryId: area })
  const plan = await data.plans.create({ title: 'Plan', parent: under('goals', goal) })
  const inPlan = await data.milestones.create({ title: 'In plan', parent: under('plans', plan) })
  const loose = await data.milestones.create({ title: 'Loose', parent: under('goals', goal) })
  const task = (title: string, parent: Parameters<typeof data.tasks.create>[0]['parent']) =>
    data.tasks.create({ title, parent })
  return {
    goal,
    plan,
    inPlan,
    loose,
    tasks: [
      await task('deep', under('milestones', inPlan)),
      await task('in plan', under('plans', plan)),
      await task('in loose', under('milestones', loose)),
      await task('in goal', under('goals', goal)),
    ],
  }
}

const outline = ({ plans, milestones, tasks }: StepNodes) => ({
  plans: plans.map((p) => [
    p.plan.title,
    p.progress,
    p.milestones.map((m) => [m.milestone.title, m.progress, m.tasks.map((t) => t.task.title)]),
    p.tasks.map((t) => t.task.title),
  ]),
  milestones: milestones.map((m) => [
    m.milestone.title,
    m.progress,
    m.tasks.map((t) => t.task.title),
  ]),
  tasks: tasks.map((t) => t.task.title),
})

describe('everything under an item', () => {
  it('comes as one tree, with progress and colour', async () => {
    const { data } = world
    const { goal, plan, inPlan, tasks } = await build()
    await data.tasks.complete(tasks[0] ?? '')
    await data.tasks.addChecklistItem(tasks[1] ?? '', { title: 'Item', done: true })
    const tree = await data.steps.under(under('goals', goal))
    expect(outline(tree)).toEqual({
      plans: [['Plan', 50, [['In plan', 100, ['deep']]], ['in plan']]],
      milestones: [['Loose', 0, ['in loose']]],
      tasks: ['in goal'],
    })
    expect(tree).toMatchObject({ goal: { id: goal }, area: { color: 'health' } })
    expect(tree.plans[0]?.tasks[0]).toMatchObject({
      goal: { id: goal },
      area: { color: 'health' },
      checklist: { done: 1, total: 1 },
    })
    expect(outline(await data.steps.under(under('plans', plan)))).toEqual({
      plans: [],
      milestones: [['In plan', 100, ['deep']]],
      tasks: ['in plan'],
    })
    expect(outline(await data.steps.under(under('milestones', inPlan))).tasks).toEqual(['deep'])
  })

  it('keeps tasks of a trashed plan or milestone in reach, and agrees with the progress shown', async () => {
    const { data } = world
    const { goal, plan, inPlan, tasks } = await build()
    await data.tasks.complete(tasks[0] ?? '')
    await data.milestones.trash(inPlan)
    const [summary] = await data.plans.list(goal)
    const first = await data.steps.under(under('goals', goal))
    expect(first.plans[0]?.tasks.map((t) => t.task.title).sort()).toEqual(['deep', 'in plan'])
    expect(first.plans[0]?.progress).toBe(summary?.progress)
    await data.plans.trash(plan)
    const second = outline(await data.steps.under(under('goals', goal)))
    expect(second.plans).toEqual([])
    expect(second.tasks.sort()).toEqual(['deep', 'in goal', 'in plan'])
  })

  it('finds the habits anywhere under it, and counts what goes with it', async () => {
    const { data } = world
    const { goal, plan, inPlan, loose } = await build()
    const habit = (name: string, id: string) =>
      data.habits.create({ name, schedule: { type: 'daily' }, parent: under('milestones', id) })
    await habit('Run', inPlan)
    await habit('Stretch', loose)
    const names = async (of: Parameters<typeof data.steps.habits>[0]) =>
      (await data.steps.habits(of)).map((item) => item.habit.name)
    expect(await names(under('goals', goal))).toEqual(['Run', 'Stretch'])
    expect(await names(under('plans', plan))).toEqual(['Run'])
    expect(await data.steps.counts(under('plans', plan))).toEqual({
      plans: 0,
      milestones: 1,
      tasks: 2,
      habits: 1,
    })
  })

  it('knows what to restore to get it back', async () => {
    const { data, clock } = world
    const { goal, plan, inPlan, loose } = await build()
    expect(await data.steps.trashed(under('plans', plan))).toBeNull()
    await data.milestones.trash(loose)
    clock.now = `${TODAY}T12:00:00Z`
    await data.goals.trash(goal)
    expect(await data.steps.trashed(under('milestones', loose))).toMatchObject({
      restore: { type: 'milestones', id: loose },
    })
    expect(await data.steps.trashed(under('milestones', inPlan))).toEqual({
      name: 'In plan',
      restore: { type: 'goals', id: goal, name: 'Goal' },
    })
    expect(await data.steps.trashed(under('plans', crypto.randomUUID()))).toBeNull()
  })

  it('stays quick with a hundred tasks', async () => {
    const { data } = world
    const goal = await data.goals.create({ title: 'Big' })
    for (let p = 0; p < 5; p++) {
      const plan = await data.plans.create({ title: `P${p}`, parent: under('goals', goal) })
      for (let m = 0; m < 4; m++) {
        const id = await data.milestones.create({ title: `M${m}`, parent: under('plans', plan) })
        for (let t = 0; t < 5; t++) {
          await data.tasks.create({ title: `T${t}`, parent: under('milestones', id) })
        }
      }
    }
    const start = performance.now()
    const tree = await data.steps.under(under('goals', goal))
    expect(performance.now() - start).toBeLessThan(500)
    expect(tree.plans.flatMap((p) => p.milestones).flatMap((m) => m.tasks)).toHaveLength(100)
  })
})

describe('plans and milestones', () => {
  it('a plan can’t end before it starts, whichever date changes', async () => {
    const { plans } = world.data
    const wrong = { fields: { endDate: 'Choose an end date after the start' } }
    const input = { title: 'Plan', startDate: '2026-12-10', endDate: '2026-12-01' }
    await expect(plans.create(input)).rejects.toMatchObject(wrong)
    const plan = await plans.create({ ...input, endDate: '2026-12-10' })
    await expect(plans.update(plan, { startDate: '2026-12-11' })).rejects.toMatchObject(wrong)
    await expect(plans.update(plan, { endDate: '2026-12-09' })).rejects.toMatchObject(wrong)
    await plans.update(plan, { startDate: '2027-01-01', endDate: '2027-02-01' })
    expect((await plans.get(plan))?.plan).toMatchObject({ endDate: '2027-02-01' })
    await plans.update(plan, { startDate: null, endDate: '2026-01-01' })
  })

  it('keeps the order the user gave, and puts a moved one last', async () => {
    const { data } = world
    const [one, two] = [
      await data.goals.create({ title: 'One' }),
      await data.goals.create({ title: 'Two' }),
    ]
    const make = (title: string, goal: string) =>
      data.milestones.create({ title, parent: under('goals', goal) })
    const [a, b, c] = [await make('a', one), await make('b', one), await make('c', two)]
    const names = async (goal: string) =>
      (await data.milestones.list(under('goals', goal))).map((m) => m.milestone.title)
    await data.milestones.setOrder([b, a])
    await data.milestones.setOrder([c])
    expect(await names(one)).toEqual(['b', 'a'])

    await data.milestones.update(b, { parent: under('goals', two) })
    expect(await names(two)).toEqual(['c', 'b'])
    // Undo gives its old place back.
    await data.milestones.update(b, { parent: under('goals', one), sort: 0 })
    expect(await names(one)).toEqual(['b', 'a'])

    const plan = (title: string) => data.plans.create({ title, parent: under('goals', one) })
    const [p, q] = [await plan('p'), await plan('q')]
    await data.plans.setOrder([q, p])
    expect((await data.plans.list(one)).map((item) => item.plan.title)).toEqual(['q', 'p'])
  })

  it('says where it belongs', async () => {
    const { data } = world
    const { goal, plan, inPlan, loose } = await build()
    expect(await data.plans.get(plan)).toMatchObject({ goal: { id: goal }, area: { name: 'Body' } })
    expect(await data.milestones.get(inPlan)).toMatchObject({
      goal: { id: goal },
      plan: { id: plan },
    })
    expect(await data.milestones.get(loose)).toMatchObject({ goal: { id: goal }, plan: null })
  })
})
