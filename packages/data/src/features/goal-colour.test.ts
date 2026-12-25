import { spanOf } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import type { Category } from '../tree'
import type { LinkOption } from './links'

const TODAY = '2026-12-24' // a Thursday
const WEEK = spanOf(TODAY, 'week', 'monday')
const NEXT_WEEK = '2026-12-29'
const daily = { type: 'daily' } as const

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${WEEK.start}T18:00:00Z`)
})

/** A goal with something of every kind linked to it, some of it done by Thursday, and one habit of its area alone. */
async function plant() {
  const { data } = world
  const area = await data.categories.create({ name: 'Body', color: 'health', icon: 'dumbbell' })
  const goal = await data.goals.create({
    title: 'Run a marathon',
    categoryId: area,
    targetDate: NEXT_WEEK,
  })
  const inGoal = { type: 'goals', id: goal } as const
  const plan = await data.plans.create({ title: 'Winter', parent: inGoal })
  const milestone = await data.milestones.create({
    title: 'Half way',
    parent: { type: 'plans', id: plan },
    dueDate: NEXT_WEEK,
  })
  const task = await data.tasks.create({
    title: 'Buy shoes',
    parent: { type: 'milestones', id: milestone },
    dueDate: TODAY,
  })
  const habit = await data.habits.create({
    name: 'Stretch',
    schedule: daily,
    parent: { type: 'tasks', id: task },
  })
  const routine = await data.routines.create({ name: 'Morning', goalId: goal }, [
    { title: 'Drink' },
  ])
  const step = (await data.routines.get(routine))?.allSteps[0]?.id ?? ''
  for (const day of [WEEK.start, '2026-12-23', TODAY]) {
    world.clock.now = `${day}T18:00:00Z`
    await data.habits.tick(habit)
  }
  await data.routines.markStep(routine, step, 'done')
  const alone = await data.habits.create({ name: 'Swim', schedule: daily, categoryId: area })
  return { area, goal, plan, milestone, task, habit, routine, alone }
}
type Planted = Awaited<ReturnType<typeof plant>>

type Areas = (Category | null | undefined)[]
const areasOf = (items: { area: Category | null }[] | null | undefined): Areas =>
  (items ?? []).map(({ area }) => area)
const areasIn = (tree: LinkOption[]): Areas =>
  tree.flatMap(({ area, under }) => [area, ...areasIn(under)])

/** Every reader that hands a screen something of the goal, with how many things it should find. */
const READERS: Record<string, [number, (ids: Planted) => Promise<Areas>]> = {
  'the list of goals': [1, async () => areasOf(await world.data.goals.list())],
  'a goal': [1, async ({ goal }) => [(await world.data.goals.get(goal))?.area]],
  'its page': [
    2,
    async ({ goal }) => {
      const page = await world.data.goals.details(goal)
      return [page?.area, ...areasOf(page?.habits)]
    },
  ],
  'its next steps': [
    1,
    async ({ goal }) =>
      ((await world.data.goals.details(goal))?.next ?? []).flatMap(({ item }) =>
        'area' in item ? [item.area] : [],
      ),
  ],
  'its steps': [
    2,
    async ({ goal }) => {
      const nodes = await world.data.steps.under({ type: 'goals', id: goal })
      return [nodes.area, ...areasOf(nodes.plans[0]?.milestones[0]?.tasks)]
    },
  ],
  'the page of a plan': [1, async ({ plan }) => [(await world.data.plans.get(plan))?.area]],
  'the page of a milestone': [
    1,
    async ({ milestone }) => [(await world.data.milestones.get(milestone))?.area],
  ],
  'a task': [1, async ({ task }) => [(await world.data.tasks.get(task))?.area]],
  Tasks: [1, async () => areasOf((await world.data.tasks.groups()).flatMap(({ items }) => items))],
  'a habit': [1, async ({ habit }) => [(await world.data.habits.get(habit))?.area]],
  Habits: [
    1,
    async ({ habit }) =>
      areasOf((await world.data.habits.list()).filter((item) => item.habit.id === habit)),
  ],
  'the habit form': [
    1,
    async ({ goal }) => [(await world.data.habits.linked({ type: 'goals', id: goal }))?.area],
  ],
  Routines: [1, async () => areasOf(await world.data.routines.list())],
  'a routine that runs': [
    1,
    async ({ routine }) => [(await world.data.routines.get(routine, TODAY))?.area],
  ],
  Today: [
    3,
    async ({ alone }) => {
      const { tasks, habits, routines } = await world.data.day(TODAY)
      return areasOf([...tasks, ...habits.filter(({ habit }) => habit.id !== alone), ...routines])
    },
  ],
  'a day of the calendar': [
    5,
    async ({ alone }) => {
      const days = await world.data.calendar.days({ start: TODAY, end: NEXT_WEEK })
      const items = days.filter(({ day }) => [TODAY, NEXT_WEEK].includes(day))
      return areasOf(items.flatMap((day) => day.items).filter(({ id }) => id !== alone))
    },
  ],
  'the habits of a day ahead': [
    1,
    async ({ habit }) => {
      const [day] = await world.data.calendar.days({ start: NEXT_WEEK, end: NEXT_WEEK })
      return areasOf(day?.ahead.filter(({ id }) => id === habit))
    },
  ],
  'the marks of a month': [
    3,
    async () =>
      (await world.data.calendar.overview({ start: TODAY, end: NEXT_WEEK })).flatMap(
        ({ marks }) => marks,
      ),
  ],
  'what something can belong to': [
    4,
    async () => areasIn(await world.data.links.tree(['goals', 'plans', 'milestones', 'tasks'])),
  ],
  search: [
    6,
    async ({ goal, plan, milestone, task, habit, routine }) => {
      const find = await world.data.search.open()
      return areasOf(
        find.byKeys([
          `goals:${goal}`,
          `plans:${plan}`,
          `milestones:${milestone}`,
          `tasks:${task}`,
          `habits:${habit}`,
          `routines:${routine}`,
        ]),
      )
    },
  ],
  'the bell': [
    1,
    async () =>
      (await world.data.news.list()).flatMap((item) => ('area' in item ? [item.area] : [])),
  ],
  'the look back at a week': [
    7,
    async () => {
      const review = await world.data.review.get(WEEK)
      return [...areasOf(review?.done), review?.best?.area, ...areasOf(review?.next)]
    },
  ],
  'goals on Progress': [1, async () => areasOf(await world.data.progressWork.goals(WEEK))],
  'coming up': [2, async () => areasOf(await world.data.progressWork.comingUp())],
  'habits on Progress': [
    1,
    async ({ habit }) =>
      areasOf(
        (await world.data.progress.habits(WEEK)).habits.filter((item) => item.habit.id === habit),
      ),
  ],
  'the year of a habit': [
    1,
    async ({ habit }) => [(await world.data.progress.year(WEEK, habit)).chosen?.area],
  ],
}

describe('a goal’s own colour', () => {
  it.each(Object.entries(READERS))('is followed by %s', async (_, [count, read]) => {
    const ids = await plant()
    const { goals, trash } = world.data
    const expectAll = async (color: string) => {
      const found = await read(ids)
      expect(found).toHaveLength(count)
      // The area stays what it is. Only its colour is the goal's.
      const look = { id: ids.area, name: 'Body', icon: 'dumbbell', color }
      expect(found).toEqual(found.map(() => expect.objectContaining(look)))
    }
    await expectAll('health')
    await goals.update(ids.goal, { color: 'personal' })
    await expectAll('personal')
    await goals.update(ids.goal, { color: null })
    await expectAll('health')

    // The trash keeps it.
    await goals.update(ids.goal, { color: 'mental' })
    await goals.trash(ids.goal)
    await trash.restore('goals', ids.goal)
    await expectAll('mental')
  })

  it('is followed by what was completed', async () => {
    const { data } = world
    const { goal, milestone } = await plant()
    await data.goals.update(goal, { color: 'personal' })
    await data.milestones.setStatus(milestone, 'completed')
    await data.goals.setStatus(goal, 'completed')
    const colours = (areas: Areas) => areas.map((area) => area?.color)
    expect(colours(areasOf((await data.review.get(WEEK))?.reached))).toEqual([
      'personal',
      'personal',
    ])
    const news = (await data.news.list()).filter(({ kind }) => kind === 'completed')
    expect(news).toMatchObject([{ area: { color: 'personal' } }, { area: { color: 'personal' } }])
  })

  it('leaves the areas themselves alone, and what counts to them', async () => {
    const { data } = world
    const { goal, area, alone } = await plant()
    await data.habits.tick(alone)
    const before = await data.progress.areas(WEEK)
    expect(before.areas).toMatchObject([{ area: { id: area, color: 'health' }, value: 5 }])
    await data.goals.update(goal, { color: 'personal' })
    expect(await data.progress.areas(WEEK)).toEqual(before)
    expect(await data.categories.list()).toMatchObject([{ id: area, color: 'health' }])
    expect((await data.habits.get(alone))?.area?.color).toBe('health')
  })

  it('stays when its area changes colour. Without one, the goal follows', async () => {
    const { data } = world
    const { goal, area } = await plant()
    const other = await data.goals.create({ title: 'Swim', categoryId: area })
    await data.goals.update(goal, { color: 'personal' })
    await data.categories.update(area, { color: 'career' })
    const colour = async (id: string) => (await data.goals.get(id))?.area?.color
    expect([await colour(goal), await colour(other)]).toEqual(['personal', 'career'])
  })

  it('works without a life area, under the name and icon of Others', async () => {
    const { data } = world
    const id = await data.goals.create({ title: 'Rest', color: 'financial' })
    expect((await data.goals.get(id))?.area).toMatchObject({
      name: 'Others',
      icon: 'shapes',
      color: 'financial',
    })
    const task = await data.tasks.create({ title: 'Sit', parent: { type: 'goals', id } })
    await data.tasks.complete(task)
    // On the wall it still counts as nothing's.
    expect((await data.progress.areas(WEEK)).areas).toEqual([{ area: null, value: 1 }])
  })

  it('goes with the goal: a goal in the trash gives its tasks and habits back to their area', async () => {
    const { data } = world
    const { goal, habit, task } = await plant()
    await data.goals.update(goal, { color: 'personal' })
    await data.goals.trash(goal)
    expect((await data.habits.get(habit))?.area).toMatchObject({ name: 'Body', color: 'health' })
    expect((await data.tasks.get(task))?.area).toMatchObject({ name: 'Body', color: 'health' })
  })

  it('is one of the ten', async () => {
    const { data } = world
    const wrong = { title: 'Red', color: 'red' as 'health' }
    await expect(data.goals.create(wrong)).rejects.toMatchObject({
      fields: { color: 'Choose a colour' },
    })
  })

  it('is copied with the goal and exported', async () => {
    const { data } = world
    const { goal } = await plant()
    await data.goals.update(goal, { color: 'personal' })
    const copy = await data.goals.duplicate(goal)
    expect((await data.goals.get(copy))?.goal.color).toBe('personal')
    const file = JSON.parse((await data.export.all({ email: 'me@example.com' })).data)
    expect(file.goals).toMatchObject([{ colour: 'personal' }, { colour: 'personal' }])
    expect(file.goals[0]).not.toHaveProperty('color')
  })

  it('may be missing on a goal that an older version saved', async () => {
    const { data, store } = world
    const { goal } = await plant()
    await store.db.goals
      .where('id')
      .equals(goal)
      .modify((row) => {
        delete (row as Partial<typeof row>).color
      })
    expect((await data.goals.get(goal))?.area?.color).toBe('health')
    await data.goals.update(goal, { color: 'personal' })
    expect((await data.goals.get(goal))?.area?.color).toBe('personal')
  })
})
