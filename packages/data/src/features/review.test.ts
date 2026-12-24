import { type Day, spanOf } from '@goalwren/domain'
import { beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const daily = { type: 'daily' } as const
const WEEK = spanOf('2026-12-24', 'week', 'monday')
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-21T08:00:00Z')
})
const on = (day: Day, time = '08:00:00') => {
  world.clock.now = `${day}T${time}Z`
}
const days = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, n) => `2026-12-${first + n}`)

it('looks back at a full week', async () => {
  const { data } = world
  const area = await data.categories.create({ name: 'Faith', color: 'spiritual', icon: 'flame' })
  const goal = await data.goals.create({ title: 'Paint the kitchen', categoryId: area })
  const pray = await data.habits.create({
    name: 'Pray',
    schedule: daily,
    parent: { type: 'goals', id: goal },
  })
  const read = await data.habits.create({ name: 'Read', schedule: daily })
  const late = await data.tasks.create({ title: 'Late', dueDate: '2026-12-22' })
  const call = await data.tasks.create({ title: 'Call', dueDate: '2026-12-30' })
  await data.tasks.create({ title: 'After next week', dueDate: '2027-01-04' })
  const stone = await data.milestones.create({
    title: 'Walls',
    parent: { type: 'goals', id: goal },
  })
  for (const day of days(21, 26)) {
    on(day)
    await data.habits.tick(pray)
    if (day < '2026-12-25') await data.habits.tick(read)
    if (day === '2026-12-23') await data.checkIns.saveEvening({ mood: 4, win: 'Slept well' })
    if (day === '2026-12-24') await data.checkIns.saveEvening({ mood: 2 })
  }
  await data.milestones.setStatus(stone, 'completed')
  // Sunday evening. Praying is still open today, and isn't held against it.
  on(WEEK.end, '18:00:00')
  await data.goals.setStatus(goal, 'completed')

  const found = await data.review.get(WEEK)
  expect(found?.done).toHaveLength(6 + 4)
  expect(found?.quiet).toBeNull()
  expect(found?.reached.map(({ type, title, area }) => [type, title, area?.name])).toEqual([
    ['goal', 'Paint the kitchen', 'Faith'],
    ['milestone', 'Walls', 'Faith'],
  ])
  expect(found?.best).toMatchObject({ habit: { id: pray }, days: days(21, 26), all: true })
  expect(found?.best?.area?.name).toBe('Faith')
  expect(found?.wins).toEqual([{ day: '2026-12-23', win: 'Slept well' }])
  // What is late is not mentioned.
  expect(found?.next.map(({ title, day }) => [title, day])).toEqual([['Call', '2026-12-30']])

  // Two days later what was due in the new week and has passed is left out too.
  await data.tasks.update(late, { dueDate: '2026-12-28' })
  on('2026-12-29')
  expect((await data.review.get(WEEK))?.next.map(({ title }) => title)).toEqual(['Call'])
  await data.tasks.complete(call)
  expect((await data.review.get(WEEK))?.next).toEqual([])
})

it('tells a quiet week by name, each once', async () => {
  const { data } = world
  const walk = await data.habits.create({ name: 'Walk', schedule: daily })
  await data.habits.tick(walk)
  on('2026-12-22')
  await data.habits.tick(walk)
  await data.tasks.complete(await data.tasks.create({ title: 'Call Ana' }))
  on('2026-12-28')
  expect(await data.review.get(WEEK)).toMatchObject({ quiet: ['Walk', 'Call Ana'], best: null })
  // A week with nothing at all has no names.
  on('2027-01-04')
  const next = spanOf('2026-12-28', 'week', 'monday')
  expect(await data.review.get(next)).toMatchObject({ quiet: [], done: [], wins: [], next: [] })
})

it('has nothing to say to someone who has just begun', async () => {
  const { data } = world
  on('2026-12-27', '18:00:00')
  expect(await data.review.summary(WEEK)).toBeNull()
  await data.tasks.complete(await data.tasks.create({ title: 'First' }))
  expect(await data.review.summary(WEEK)).toBeNull()
  // The week after it does.
  expect(await data.review.summary(spanOf('2026-12-28', 'week', 'monday'))).not.toBeNull()
})

it('waits until the whole history is on this device', async () => {
  const { data, store } = world
  await data.tasks.complete(await data.tasks.create({ title: 'First' }))
  on('2026-12-28')
  expect(await data.review.summary(WEEK)).not.toBeNull()
  await store.db.state.update('sync', { complete: false })
  expect(await data.review.summary(WEEK)).toBeNull()
})

it('follows the user’s own week and day across a new year', async () => {
  const { data } = world
  await data.profile.update({ weekStart: 'sunday', dayEndsAt: 180 })
  const week = spanOf('2027-01-01', 'week', 'sunday')
  expect(week).toMatchObject({ start: '2026-12-27', end: '2027-01-02' })
  const add = async (day: Day, time: string) => {
    on(day, time)
    await data.tasks.complete(await data.tasks.create({ title: `${day} ${time}` }))
  }
  // 2:30 on Sunday the 27th in Lagos still belongs to Saturday, and so does 2:30 on Sunday the 3rd.
  await add('2026-12-27', '01:30:00')
  await add('2026-12-27', '08:00:00')
  await add('2027-01-01', '08:00:00')
  await add('2027-01-03', '01:30:00')
  await add('2027-01-03', '08:00:00')
  expect((await data.review.get(week))?.done.map(({ day }) => day)).toEqual([
    '2026-12-27',
    '2027-01-01',
    '2027-01-02',
  ])
})
