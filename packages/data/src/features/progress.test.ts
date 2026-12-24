import { addDays, type Day, type SpanUnit, spanOf, type WeekStart } from '@goalwren/domain'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

// 2026-12-01 is a Tuesday.
const daily = { type: 'daily' } as const
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-01T08:00:00Z')
  await world.data.profile.update({ weekStart: 'monday' })
})
afterEach(() => world.data.close())

const at = (day: Day, time = '08:00') => {
  world.clock.now = `${day}T${time}:00Z`
}
const of = (day: Day, unit: SpanUnit, weekStart: WeekStart = 'monday') =>
  spanOf(day, unit, weekStart)
const habit = (name: string, schedule: Parameters<typeof make>[0]['schedule'] = daily) =>
  make({ name, schedule })
const make = (input: Parameters<typeof world.data.habits.create>[0]) =>
  world.data.habits.create(input)
/** Ticks a habit on each of these days, on the day itself. */
async function tick(id: string, days: Day[]) {
  for (const day of days) {
    at(day)
    await world.data.habits.tick(id)
  }
}
const from = (start: Day, count: number) =>
  Array.from({ length: count }, (_, i) => addDays(start, i))
const task = async (title: string, day: Day, more: object = {}) => {
  at(day)
  const id = await world.data.tasks.create({ title, ...more })
  await world.data.tasks.complete(id)
  return id
}

it('counts what was done, day by day, and compares as many days', async () => {
  const { data } = world
  const read = await habit('Read')
  await tick(read, ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-13'])
  await tick(read, ['2026-12-14', '2026-12-15', '2026-12-16'])
  await task('Call', '2026-12-16')
  await task('Write', '2026-12-16')
  // By hand: 1, 1 and 3 so far. By Wednesday of the week before there were two.
  expect(await data.progress.done(of('2026-12-16', 'week'))).toMatchObject({ total: 5, before: 2 })
  const { bars } = await data.progress.done(of('2026-12-16', 'week'))
  expect(bars.map(({ value }) => value)).toEqual([1, 1, 3, 0, 0, 0, 0])
  // Once it is over, all of it is compared with all of the one before.
  at('2026-12-21')
  expect(await data.progress.done(of('2026-12-16', 'week'))).toMatchObject({ total: 5, before: 4 })
  const month = await data.progress.done(of('2026-12-16', 'month'))
  expect(month.bars.map(({ value }) => value)).toEqual([0, 4, 5, 0, 0])
  expect(month.total).toBe(9)
})

it('compares with nothing from before the first day', async () => {
  const { data } = world
  const read = await habit('Read')
  await tick(read, ['2026-12-01', '2026-12-08'])
  // The week before began on 30 November, a day before the account did.
  expect((await data.progress.done(of('2026-12-08', 'week'))).before).toBeNull()
  at('2026-12-15')
  expect((await data.progress.done(of('2026-12-15', 'week'))).before).toBe(1)
  expect((await data.progress.done(of('2026-12-15', 'month'))).before).toBeNull()
  at('2027-01-02')
  expect((await data.progress.done(of('2027-01-02', 'month'))).before).toBe(1)
  expect((await data.progress.done(of('2027-01-02', 'year'))).before).toBeNull()
  // A device that has the past from another one knows better.
  await world.store.db.habit_logs.update((await world.store.db.habit_logs.toArray())[0]?.id ?? '', {
    day: '2025-06-01',
  })
  expect((await data.progress.done(of('2027-01-02', 'year'))).before).toBe(0)
})

it('counts a late tick on its own day, and a day until 3:00', async () => {
  const { data } = world
  await data.profile.update({ dayEndsAt: 180 })
  const read = await habit('Read')
  at('2026-12-14')
  await data.habits.tick(read, '2026-12-13')
  await data.habits.tick(read, '2026-12-12')
  // 1:30 on Tuesday in Lagos is still Monday.
  at('2026-12-15', '00:30')
  await data.habits.tick(read)
  await data.tasks.complete(await data.tasks.create({ title: 'Late' }))
  const { bars, today } = await data.progress.done(of('2026-12-14', 'week'))
  expect(today).toBe('2026-12-14')
  expect(bars[0]?.value).toBe(2)
  expect((await data.progress.done(of('2026-12-12', 'week'))).total).toBe(2)
})

it('gives weeks that start on Sunday their own bars', async () => {
  const { data } = world
  await data.profile.update({ weekStart: 'sunday' })
  const read = await habit('Read')
  await tick(read, ['2026-12-12', '2026-12-13', '2026-12-14'])
  const { bars, before } = await data.progress.done(of('2026-12-14', 'week', 'sunday'))
  expect(bars.map(({ start, value }) => [start, value]).slice(0, 2)).toEqual([
    ['2026-12-13', 1],
    ['2026-12-14', 1],
  ])
  expect(before).toBe(0)
})

it('keeps its days when the clocks change', async () => {
  world.data.close()
  world = await offlineData('2026-10-19T08:00:00Z', 'Europe/Berlin')
  const read = await habit('Read')
  // Clocks go back on Sunday 25 October. 23:30 there is 21:30 UTC before, and 22:30 after.
  at('2026-10-24', '21:30')
  await world.data.habits.tick(read)
  at('2026-10-25', '22:30')
  await world.data.habits.tick(read)
  const { bars } = await world.data.progress.done(of('2026-10-25', 'week'))
  expect(bars.map(({ value }) => value)).toEqual([0, 0, 0, 0, 0, 1, 1])
})

it('says how much of its plan each habit kept, the best first', async () => {
  const { data } = world
  const read = await habit('Read')
  const swim = await habit('Swim', { type: 'weekly', timesPerPeriod: 3 })
  const rent = await habit('Rent', { type: 'monthly', timesPerPeriod: 1 })
  const rest = await habit('Rest')
  const gone = await habit('Gone')
  await tick(gone, from('2026-12-07', 7))
  await tick(read, from('2026-12-07', 5))
  await tick(swim, from('2026-12-07', 4))
  at('2026-12-08')
  await data.habits.pause(rest)
  at('2026-12-12')
  await data.habits.resume(rest)
  await tick(rest, ['2026-12-12'])
  await tick(rent, ['2026-12-09'])
  at('2026-12-16')
  await data.habits.trash(gone)

  const { percent, habits } = await data.progress.habits(of('2026-12-07', 'week'))
  // Read 5 of 7. Swim 3 of 3, the fourth time doesn't count. Rest 1 of 3: Monday, Saturday and Sunday.
  expect(habits.map((item) => [item.habit.name, item.percent])).toEqual([
    ['Swim', 100],
    ['Read', 71],
    ['Rest', 33],
    // A month doesn't fit in a week.
    ['Rent', null],
  ])
  // 9 of 13, all together.
  expect(percent).toBe(69)
})

it('keeps the past as it was when a schedule changes', async () => {
  const { data } = world
  const run = await habit('Run')
  await tick(run, from('2026-12-07', 7))
  at('2026-12-14')
  await data.habits.changeSchedule(run, { schedule: { type: 'weekdays', weekdays: [1, 3, 5] } })
  await tick(run, ['2026-12-14', '2026-12-18'])
  at('2026-12-22')
  const percents = async (day: Day, unit: SpanUnit) =>
    (await data.progress.habits(of(day, unit))).habits.map(({ percent }) => percent)
  expect(await percents('2026-12-07', 'week')).toEqual([100])
  expect(await percents('2026-12-14', 'week')).toEqual([67])
  // Six open days, seven done, two of three, and Monday the 21st: 9 of 17.
  expect(await percents('2026-12-07', 'month')).toEqual([53])
  // Only Monday has ended this week. That is too little to say anything.
  expect(await percents('2026-12-22', 'week')).toEqual([null])
})

it('shows archived and ended habits only in the times they were part of', async () => {
  const { data } = world
  const old = await habit('Old')
  const ended = await habit('Ended')
  await tick(old, from('2026-12-07', 3))
  await tick(ended, from('2026-12-07', 5))
  await data.habits.end(ended)
  at('2026-12-12')
  await data.habits.archive(old)
  at('2026-12-23')
  const shown = async (day: Day) =>
    (await data.progress.habits(of(day, 'week'))).habits.map(({ habit, percent }) => [
      habit.name,
      percent,
    ])
  // Archived on Saturday, so Friday was the last day it asked for: 3 of 5.
  expect(await shown('2026-12-07')).toEqual([
    ['Ended', 100],
    ['Old', 60],
  ])
  expect(await shown('2026-12-14')).toEqual([])
  const wall = await data.progress.year(of('2026-12-23', 'week'))
  expect(wall.days.find(({ day }) => day === '2026-12-11')).toMatchObject({ done: 1, planned: 2 })
  expect(wall.days.find(({ day }) => day === '2026-12-14')).toMatchObject({ planned: 0 })
  const streaks = await data.progress.streaks()
  expect(streaks.get(ended)).toMatchObject({ current: 5, best: 5 })
  expect(streaks.get(old)).toMatchObject({ best: 3 })
})

it('has a tile for each day of a year, or of the last 53 weeks', async () => {
  const { data } = world
  const read = await habit('Read')
  const run = await habit('Run', { type: 'weekdays', weekdays: [1, 3] })
  await tick(read, ['2026-12-07', '2026-12-08'])
  await tick(run, ['2026-12-07'])
  at('2026-12-10')
  const recent = await data.progress.year(of('2026-12-10', 'week'))
  expect(recent.period).toEqual({ start: '2025-12-08', end: '2026-12-10' })
  expect(recent.days).toHaveLength(52 * 7 + 4)
  const shades = recent.days.slice(-4).map(({ done, planned, shade }) => [done, planned, shade])
  // Both, one of one, none of two, and today with nothing done yet.
  expect(shades).toEqual([
    [2, 2, 3],
    [1, 1, 3],
    [0, 2, 0],
    [0, 1, null],
  ])
  const one = await data.progress.year(of('2026-12-10', 'week'), run)
  expect(one.chosen?.habit.name).toBe('Run')
  expect(one.habits).toHaveLength(2)
  expect(one.days.slice(-4).map(({ mark }) => mark)).toEqual(['done', 'free', 'missed', 'free'])

  at('2028-12-31')
  const leap = await data.progress.year(of('2028-03-01', 'year'))
  expect(leap.days).toHaveLength(366)
  expect(leap.days.at(-1)?.day).toBe('2028-12-31')
  expect((await data.progress.year(of('2024-03-01', 'year'))).habits).toEqual([])
})

it('sorts what was done by the area of the item, or of its goal', async () => {
  const { data } = world
  const health = await data.categories.create({ name: 'Health', icon: 'heart', color: 'health' })
  at('2026-12-01', '09:00')
  const garden = await data.categories.create({ name: 'Garden', icon: 'leaf', color: 'financial' })
  const goal = await data.goals.create({ title: 'Get fit', categoryId: health })
  const walk = await make({
    name: 'Walk',
    schedule: daily,
    categoryId: garden,
    parent: { type: 'goals', id: goal },
  })
  await task('Too early', '2026-12-05', { categoryId: garden })
  await tick(walk, ['2026-12-07', '2026-12-08'])
  await task('Plant', '2026-12-08', { categoryId: garden })
  await task('Something', '2026-12-08')
  await data.categories.trash(garden)
  const { areas } = await data.progress.areas(of('2026-12-08', 'week'))
  expect(areas.map(({ area, value }) => [area?.name ?? null, value])).toEqual([
    ['Health', 2],
    ['Garden', 1],
    [null, 1],
  ])
  // What the areas add up to is what "Done" says.
  expect((await data.progress.done(of('2026-12-08', 'week'))).total).toBe(4)
})

it('counts what has no area under Others', async () => {
  const { data, store } = world
  const others = crypto.randomUUID()
  await store.write((writer) =>
    writer.save('categories', others, { name: 'Others', color: 'others', isDefault: true }),
  )
  await task('Something', '2026-12-08')
  await task('Something else', '2026-12-08', { categoryId: others })
  const { areas } = await data.progress.areas(of('2026-12-08', 'week'))
  expect(areas.map(({ area, value }) => [area?.name, value])).toEqual([['Others', 2]])
})

it('says the same from memory as from the database', async () => {
  const { data } = world
  const read = await habit('Read')
  await tick(
    read,
    from('2026-12-05', 14).filter((_, i) => i % 3 > 0),
  )
  at('2026-12-20')
  const all = async () => {
    const spans = [of('2026-12-08', 'week'), of('2026-12-20', 'week'), of('2026-12-20', 'year')]
    return Promise.all(
      spans.flatMap((span) => [
        data.progress.done(span),
        data.progress.habits(span),
        data.progress.year(span),
      ]),
    )
  }
  const fresh = await all()
  await data.progress.readAhead()
  expect(await all()).toEqual(fresh)
  await data.habits.tick(read, '2026-12-19')
  expect((await data.progress.done(of('2026-12-20', 'week'))).total).toBe(4)
})

it('waits for the whole history on a new device', async () => {
  const { data, store } = world
  expect(await data.progress.ready()).toBe(true)
  await store.db.state.update('sync', { complete: false })
  expect(await data.progress.ready()).toBe(false)
})
