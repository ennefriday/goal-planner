import { beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23' // a Wednesday
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
})

it('shows what is scheduled, with its state, area, time and streak', async () => {
  const { data } = world
  const health = await data.categories.create({
    name: 'Health',
    icon: 'heart-pulse',
    color: 'health',
  })
  const spirit = await data.categories.create({ name: 'Spirit', icon: 'flame', color: 'spiritual' })
  const goal = await data.goals.create({ title: 'Get fit', categoryId: health })
  const walk = await data.habits.create({
    name: 'Walk',
    schedule: { type: 'weekly', timesPerPeriod: 3 },
    parent: { type: 'goals', id: goal },
    categoryId: spirit,
  })
  await data.habits.create({
    name: 'Pray',
    schedule: { type: 'daily' },
    times: [{ time: '18:00' }, { time: '05:30' }],
    categoryId: spirit,
  })
  await data.habits.create({ name: 'Rest', schedule: { type: 'weekdays', weekdays: [0] } })
  await data.habits.tick(walk)
  const { habits } = await data.day(TODAY)
  expect(habits).toMatchObject([
    {
      habit: { name: 'Pray' },
      state: 'open',
      area: { color: 'spiritual' },
      goal: null,
      times: [{ time: '05:30' }, { time: '18:00' }],
      period: null,
      streak: { current: 0, unit: 'day' },
    },
    {
      habit: { name: 'Walk' },
      state: 'done',
      area: { color: 'health' },
      goal: { title: 'Get fit' },
      period: { unit: 'week', done: 1, target: 3 },
      streak: { unit: 'week' },
    },
  ])
})

it('tells a day off from having no habits at all', async () => {
  const { data } = world
  expect(await data.day(TODAY)).toMatchObject({ habits: [], anyHabits: false })
  const id = await data.habits.create({
    name: 'Rest',
    schedule: { type: 'weekdays', weekdays: [0] },
  })
  expect(await data.day(TODAY)).toMatchObject({ habits: [], anyHabits: true })
  await data.habits.end(id)
  expect((await data.day(TODAY)).anyHabits).toBe(false)
})

it('shows tasks that are due, overdue, done today or chosen this morning', async () => {
  const { tasks, checkIns, day } = world.data
  const add = (title: string, dueDate: string | null) => tasks.create({ title, dueDate })
  await add('Late', '2026-12-20')
  await add('Due', TODAY)
  await add('Tomorrow', '2026-12-24')
  await add('Some day', null)
  const chosen = await add('Chosen', null)
  await tasks.complete(await add('Finished', null))
  await tasks.cancel(await add('Cancelled', TODAY))
  await checkIns.saveMorning({ topTaskIds: [chosen] })
  const show = async (date: string) =>
    Object.fromEntries((await day(date)).tasks.map((item) => [item.task.title, item]))
  const today = await show(TODAY)
  expect(Object.keys(today).sort()).toEqual(['Chosen', 'Due', 'Finished', 'Late'])
  expect(today.Late).toMatchObject({ overdue: true, state: 'open' })
  expect(today.Due).toMatchObject({ overdue: false })
  expect(today.Chosen).toMatchObject({ isTop: true })
  expect(today.Finished).toMatchObject({ state: 'done' })
  expect(Object.keys(await show('2026-12-24'))).toEqual(['Tomorrow'])
})

it('shows overdue tasks first, and nothing moves when one is done', async () => {
  const { tasks, day } = world.data
  const add = (title: string, more: object) => tasks.create({ title, ...more })
  await add('Any time', { dueDate: TODAY })
  await add('At nine', { dueDate: TODAY, dueTime: '09:00' })
  const late = await add('Late', { dueDate: '2026-12-20' })
  await tasks.addChecklistItem(late, { title: 'Step', done: true })
  const names = async () => (await day(TODAY)).tasks.map(({ task }) => task.title)
  const before = await names()
  expect(before).toEqual(['Late', 'At nine', 'Any time'])
  await tasks.complete(late)
  expect(await names()).toEqual(before)
  expect((await day(TODAY)).tasks[0]).toMatchObject({
    state: 'done',
    overdue: false,
    checklist: { done: 1, total: 1 },
  })
})

it('shows the morning’s choices on top in the order they were chosen, also when done', async () => {
  const { tasks, checkIns, day } = world.data
  await tasks.create({ title: 'Late', dueDate: '2026-12-20' })
  const due = await tasks.create({ title: 'Due', dueDate: TODAY })
  const later = await tasks.create({ title: 'Later', dueDate: '2026-12-30' })
  const names = async () => (await day(TODAY)).tasks.map(({ task }) => task.title)
  expect(await names()).toEqual(['Late', 'Due'])
  await checkIns.saveMorning({ topTaskIds: [later, due] })
  expect(await names()).toEqual(['Later', 'Due', 'Late'])
  await tasks.complete(later)
  expect(await names()).toEqual(['Later', 'Due', 'Late'])
})

it('brings what the evening before wanted to do better', async () => {
  const { data, clock } = world
  const now = clock.now
  await data.checkIns.saveEvening({ mood: 3, improve: 'Start earlier' })
  expect(await data.day(TODAY)).toMatchObject({ checkIn: { mood: 3 }, improve: null })
  clock.now = new Date(Date.parse(now) + 86_400_000).toISOString()
  const next = await data.day(await data.today())
  expect(next).toMatchObject({ checkIn: null, improve: 'Start earlier' })
})

it('an earlier day shows only what was done on it', async () => {
  const { tasks, day } = world.data
  await tasks.create({ title: 'Missed', dueDate: '2026-12-22' })
  const done = await tasks.create({ title: 'Done' })
  await tasks.complete(done, '2026-12-22')
  const yesterday = async (keep?: string[]) =>
    (await day('2026-12-22', keep)).tasks.map(({ task, state }) => [task.title, state])
  expect(await yesterday()).toEqual([['Done', 'done']])
  // Right after a tap it stays on screen.
  await tasks.reopen(done)
  expect(await yesterday([done])).toEqual([['Done', 'open']])
  expect(await yesterday()).toEqual([])
})

it('tells a day without anything to do from having nothing at all', async () => {
  const { tasks, day } = world.data
  expect((await day(TODAY)).anything).toBe(false)
  const id = await tasks.create({ title: 'Some day' })
  expect(await day(TODAY)).toMatchObject({ tasks: [], anything: true })
  await tasks.complete(id, '2026-12-20')
  expect((await day(TODAY)).anything).toBe(false)
})

it('shows routines with steps that follow the habits in them', async () => {
  const { data } = world
  const read = await data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
  const id = await data.routines.create({ name: 'Evening', time: '21:00' }, [
    { habitId: read },
    { title: 'Lights out' },
  ])
  const steps = async () => (await data.day(TODAY)).routines[0]
  expect(await steps()).toMatchObject({
    complete: false,
    steps: [{ title: 'Read', state: 'open' }, {}],
  })
  await data.habits.tick(read)
  expect(await steps()).toMatchObject({ steps: [{ state: 'done' }, { state: 'open' }] })
  const second = (await steps())?.steps[1]?.id ?? ''
  await data.routines.markStep(id, second, 'skipped')
  expect((await steps())?.complete).toBe(true)
  await data.habits.untick(read)
  expect((await steps())?.complete).toBe(false)
  // A skipped habit step is not logged.
  const first = (await steps())?.steps[0]?.id ?? ''
  await data.routines.markStep(id, first, 'skipped')
  expect((await data.day(TODAY)).habits).toMatchObject([{ state: 'open' }])
})

it('updates what is on screen after a change, including older days that a sync brings', async () => {
  const { data, store } = world
  const id = await data.habits.create({ name: 'Read', schedule: { type: 'daily' } })
  const states: string[] = []
  const watching = data
    .watch(() => data.day(TODAY))
    .subscribe({ next: ({ habits }) => states.push(habits[0]?.state ?? 'none') })
  await expect.poll(() => states.at(-1)).toBe('open')
  await data.habits.tick(id)
  await expect.poll(() => states.at(-1)).toBe('done')
  watching.unsubscribe()

  const { saveIncoming } = await import('../incoming')
  await data.day(TODAY) // the older days are in memory now
  const time = '2026-12-10T10:00:00+00:00'
  const base = { created_at: time, updated_at: time, deleted_at: null, habit_id: id }
  await saveIncoming(
    store.db,
    [
      {
        table: 'habit_schedules',
        row: {
          ...base,
          id: 's',
          rev: 1,
          starts_on: '2026-12-19',
          type: 'daily',
          week_start: 'monday',
        },
      },
      ...['19', '20', '21', '22'].map((day, n) => ({
        table: 'habit_logs',
        row: { ...base, id: day, rev: n + 2, day: `2026-12-${day}`, done: true },
      })),
    ],
    { rev: 5 },
  )
  expect((await data.day(TODAY)).habits[0]?.streak?.current).toBe(5)
})
