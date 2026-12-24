import { beforeEach, expect, it } from 'vitest'
import { fakeServer, offlineData, TestDevice } from '../testing/harness'
import type { NewsItem } from './news'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-01T09:00:00Z')
})
const at = (moment: string) => {
  world.clock.now = `${moment}Z`
}
const short = (items: NewsItem[]) =>
  items.map((item) => [item.kind, 'title' in item ? item.title : null, item.day])

it('is empty at first', async () => {
  expect(await world.data.news.list()).toEqual([])
  expect(await world.data.news.unseen()).toBe(false)
})

it('lists badges and what was completed, newest first, for 30 days', async () => {
  const { data } = world
  const goal = await data.goals.create({ title: 'Paint' })
  const stone = await data.milestones.create({
    title: 'Walls',
    parent: { type: 'goals', id: goal },
  })
  at('2026-12-02T10:00:00')
  await data.milestones.setStatus(stone, 'completed')
  at('2026-12-02T11:00:00')
  await data.goals.setStatus(goal, 'completed')
  const found = await data.news.list()
  expect(found.map(({ kind }) => kind).sort()).toEqual([
    'badge',
    'badge',
    'badge',
    'completed',
    'completed',
  ])
  expect(short(found).filter(([kind]) => kind === 'completed')).toEqual([
    ['completed', 'Paint', '2026-12-02'],
    ['completed', 'Walls', '2026-12-02'],
  ])
  at('2026-12-31T23:00:00')
  // The 31st in Lagos by then is 1 January: 2 December is 30 days before.
  expect((await data.news.list()).map(({ day }) => day)).not.toContain('2026-12-01')
  at('2027-01-01T09:00:00')
  expect(await data.news.list()).toEqual([])
})

it('shows each open deadline once, at its latest moment', async () => {
  const { data } = world
  const goal = await data.goals.create({ title: 'Course', targetDate: '2026-12-20' })
  await data.milestones.create({
    title: 'Paper',
    dueDate: '2026-12-22',
    parent: { type: 'goals', id: goal },
  })
  const on = async (day: string) => {
    at(`${day}T09:00:00`)
    // Two of one morning come in the order of their ids, which are new each time.
    return short(await data.news.list())
      .filter(([kind]) => kind === 'deadline')
      .sort((a, b) => String(a[1]).localeCompare(String(b[1])))
  }
  expect(await on('2026-12-12')).toEqual([])
  expect(await on('2026-12-18')).toEqual([['deadline', 'Course', '2026-12-13']])
  expect(await on('2026-12-21')).toEqual([
    ['deadline', 'Course', '2026-12-21'],
    ['deadline', 'Paper', '2026-12-21'],
  ])
  await data.goals.setStatus(goal, 'on_hold')
  // A resting goal's deadlines are quiet, its milestones' too, as on Progress.
  expect(await on('2026-12-22')).toEqual([])
})

it('has no moment before the item was made', async () => {
  const { data } = world
  await data.goals.create({ title: 'Soon', targetDate: '2026-12-04' })
  await data.goals.create({ title: 'Long past', targetDate: '2026-11-04' })
  expect((await data.news.list()).filter(({ kind }) => kind === 'deadline')).toEqual([])
})

it('gives a dot for a deadline that begins the day after the last look', async () => {
  const { data } = world
  await data.profile.update({ dayEndsAt: 180 })
  await data.goals.create({ title: 'Course', targetDate: '2026-12-09' })
  at('2026-12-08T22:00:00')
  await data.news.seen()
  expect(await data.news.unseen()).toBe(false)
  // 02:30 in Lagos on the 9th is still the 8th.
  at('2026-12-09T01:30:00')
  expect(await data.news.unseen()).toBe(false)
  at('2026-12-09T02:00:00')
  expect(await data.news.unseen()).toBe(true)
  expect(await data.news.seen()).toBe('2026-12-08T22:00:00.000Z')
  expect(await data.news.unseen()).toBe(false)
})

it('greets someone who never looked only with yesterday and today', async () => {
  const { data } = world
  const goal = await data.goals.create({ title: 'Old' })
  await data.goals.setStatus(goal, 'completed')
  at('2026-12-02T09:00:00')
  expect(await data.news.unseen()).toBe(true)
  at('2026-12-03T09:00:00')
  expect(await data.news.unseen()).toBe(false)
  expect(await data.news.seen()).toBeNull()
})

it('clears the dot also for what a slow clock dates ahead', async () => {
  const { data, store } = world
  await data.goals.create({ title: 'Ahead' })
  await store.db.state.update('sync', { offset: 3_600_000 })
  const goal = await data.goals.create({ title: 'Done' })
  await data.goals.setStatus(goal, 'completed')
  await store.db.state.update('sync', { offset: 0 })
  await data.news.seen()
  expect(await data.news.unseen()).toBe(false)
})

it('offers the week from its last evening until two days later', async () => {
  const { data } = world
  const task = await data.tasks.create({ title: 'Call' })
  await data.tasks.complete(task)
  const weeks = async (moment: string) => {
    at(moment)
    return (await data.news.list()).flatMap((item) =>
      item.kind === 'review' ? [[item.id, item.day]] : [],
    )
  }
  expect(await weeks('2026-12-06T12:00:00')).toEqual([])
  const offered = [['review:2026-11-30', '2026-12-06']]
  expect(await weeks('2026-12-06T16:00:00')).toEqual(offered)
  expect(await weeks('2026-12-08T09:00:00')).toEqual(offered)
  expect(await weeks('2026-12-09T09:00:00')).toEqual([])
})

it('asks for a look at an entry with two versions', async () => {
  const { data, store } = world
  const id = await store.write((writer) =>
    writer.create('journal_entries', { title: 'Trip', plainText: 'One', day: '2026-12-01' }),
  )
  at('2026-12-02T09:00:00')
  await store.write((writer) =>
    writer.create('journal_entries', {
      title: 'Trip',
      plainText: 'Two',
      day: '2026-12-01',
      conflictOf: id,
    }),
  )
  expect(await data.news.list()).toEqual([
    {
      kind: 'journal',
      id: `journal:${id}`,
      at: '2026-12-02T09:00:00.000Z',
      day: '2026-12-02',
      entryId: id,
      title: 'Trip',
    },
  ])
  await data.journal.keepOnly(id)
  expect(await data.news.list()).toEqual([])
})

it('keeps the look on every device, and says nothing until all has arrived', async () => {
  const server = fakeServer()
  const user = await server.newUser()
  const phone = await TestDevice.start(server, user)
  const laptop = await TestDevice.start(server, user)
  const goal = await phone.data.goals.create({ title: 'Paint' })
  await phone.data.goals.setStatus(goal, 'completed')
  expect(await laptop.data.news.unseen()).toBe(false)
  expect(await laptop.data.news.seen()).toBeNull()
  expect((await laptop.data.profile.get()).newsSeenAt).toBeNull()
  await phone.settle()
  await laptop.settle()
  expect(await laptop.data.news.unseen()).toBe(true)
  await phone.data.news.seen()
  await phone.settle()
  await laptop.settle()
  expect(await laptop.data.news.unseen()).toBe(false)
})
