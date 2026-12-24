import { type Day, type SpanUnit, spanOf } from '@goalwren/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23'
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
})
/** Noon of a day, in Lagos. */
const on = (day: Day, time = '11:00:00') => {
  world.clock.now = `${day}T${time}Z`
}
const span = (day: Day, unit: SpanUnit) => spanOf(day, unit, 'monday')

describe('tasks', () => {
  const counts = async (day: Day, unit: SpanUnit) => {
    const { bars, ...rest } = await world.data.progressWork.tasks(span(day, unit), 'monday')
    return { finished: bars.map(({ value }) => value), ...rest }
  }

  it('counts a week by hand: late, without a date, reopened, cancelled, moved and in the trash', async () => {
    const { tasks } = world.data
    const add = (title: string, dueDate?: Day) => tasks.create({ title, dueDate })
    on('2026-12-21')
    const early = await add('Early', '2026-12-25')
    const late = await add('Late', '2026-12-20')
    const undated = await add('No date')
    const reopened = await add('Reopened', '2026-12-22')
    const cancelled = await add('Cancelled', '2026-12-22')
    const doneThenCancelled = await add('Done, then cancelled', '2026-12-22')
    const moved = await add('Moved after it was done', '2026-12-20')
    const trashed = await add('Trashed', '2026-12-22')
    await add('Open and late', '2026-12-22')
    await add('Open for today', TODAY)
    await add('Open without a date')
    const lastWeek = await add('Done last week')
    const gone = await add('Open in the trash', '2026-12-01')

    await tasks.complete(lastWeek, '2026-12-20')
    for (const id of [early, late, reopened, moved]) await tasks.complete(id)
    await tasks.cancel(cancelled)
    await tasks.trash(gone)
    on('2026-12-22')
    for (const id of [undated, trashed, doneThenCancelled]) await tasks.complete(id)
    await tasks.reopen(reopened)
    await tasks.cancel(doneThenCancelled)
    await tasks.trash(trashed)
    // The date it has now is the one it is judged by.
    await tasks.update(moved, { dueDate: '2026-12-21' })
    on(TODAY)

    expect(await counts(TODAY, 'week')).toEqual({
      // Monday: Early, Late, Moved. Tuesday: No date.
      finished: [3, 1, 0, 0, 0, 0, 0],
      // Early and Moved, of those and Late.
      onTime: { count: 2, of: 3 },
      // Reopened, and three that were never done.
      open: 4,
      // Reopened, and "Open and late".
      overdue: 2,
    })
    expect((await counts('2026-12-14', 'week')).finished).toEqual([0, 0, 0, 0, 0, 0, 1])
    // December: 1 to 6, 7 to 13, 14 to 20, 21 to 27, 28 to 31.
    expect((await counts(TODAY, 'month')).finished).toEqual([0, 0, 1, 4, 0])
    expect((await counts(TODAY, 'year')).finished.at(-1)).toBe(5)
  })

  it('counts a task that comes back from the trash again', async () => {
    const { tasks, trash } = world.data
    const id = await tasks.create({ title: 'Back' })
    await tasks.complete(id)
    await tasks.trash(id)
    expect((await counts(TODAY, 'week')).finished).toEqual([0, 0, 0, 0, 0, 0, 0])
    await trash.restore('tasks', id)
    expect((await counts(TODAY, 'week')).finished).toEqual([0, 0, 1, 0, 0, 0, 0])
  })

  it('gives what was finished before the day ended to that day, also across a new year', async () => {
    const { tasks, profile } = world.data
    await profile.update({ dayEndsAt: 180 })
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((title) => tasks.create({ title })))
    // In Lagos: 2:59 and 3:01 on New Year's Day, and noon.
    on('2027-01-01', '01:59:00')
    await tasks.complete(a ?? '')
    on('2027-01-01', '02:01:00')
    await tasks.complete(b ?? '')
    on('2027-01-01')
    await tasks.complete(c ?? '')
    expect((await counts('2027-01-01', 'week')).finished).toEqual([0, 0, 0, 1, 2, 0, 0])
    expect((await counts('2027-01-01', 'year')).finished[0]).toBe(2)
    expect((await counts('2026-06-01', 'year')).finished.at(-1)).toBe(1)
  })

  it('follows the clock on the night it changes', async () => {
    world.clock.timeZone = 'Europe/Berlin'
    const { tasks } = world.data
    const [a, b] = await Promise.all(['a', 'b'].map((title) => tasks.create({ title })))
    // Summer time ends on 25 October 2026. 23:30 on Saturday, and 23:30 on Sunday with the other offset.
    on('2026-10-24', '21:30:00')
    await tasks.complete(a ?? '')
    on('2026-10-25', '22:30:00')
    await tasks.complete(b ?? '')
    expect((await counts('2026-10-25', 'week')).finished).toEqual([0, 0, 0, 0, 0, 1, 1])
  })
})

describe('goals', () => {
  const over = async (day: Day, unit: SpanUnit) =>
    (await world.data.progressWork.goals(span(day, unit))).map(
      ({ goal, moved, completedOn, added }) => ({
        title: goal.title,
        moved,
        ...(completedOn && { completedOn }),
        ...(added && { added }),
      }),
    )
  const under = (id: string) => ({ type: 'goals' as const, id })

  it('goes down honestly when steps are added, and says how many', async () => {
    const { goals, tasks } = world.data
    on('2026-10-05')
    const id = await goals.create({ title: 'Move house' })
    const [first] = await Promise.all(
      ['Pack', 'Drive'].map((title) => tasks.create({ title, parent: under(id) })),
    )
    await tasks.complete(first ?? '')
    on('2026-11-10')
    await tasks.create({ title: 'Paint', parent: under(id) })
    await tasks.create({ title: 'Clean', parent: under(id) })
    on(TODAY)
    expect(await over('2026-10-05', 'month')).toEqual([{ title: 'Move house', moved: 50 }])
    expect(await over('2026-11-10', 'month')).toEqual([
      { title: 'Move house', moved: -25, added: 2 },
    ])
    expect(await over(TODAY, 'month')).toEqual([{ title: 'Move house', moved: 0 }])
    expect(await over(TODAY, 'year')).toEqual([{ title: 'Move house', moved: 25 }])
    const [line] = await world.data.progressWork.goals(span('2026-11-10', 'month'))
    expect(line?.line).toEqual([
      { day: '2026-10-31', percent: 50 },
      { day: '2026-11-10', percent: 25 },
      { day: '2026-11-30', percent: 25 },
    ])
    // Before it existed there is nothing.
    expect(await over('2026-09-10', 'month')).toEqual([])
  })

  it('keeps earlier values when a goal is measured in another way', async () => {
    const { goals, tasks } = world.data
    on('2026-11-02')
    const id = await goals.create({ title: 'Save' })
    await tasks.complete(await tasks.create({ title: 'Open account', parent: under(id) }))
    on('2026-12-01')
    await goals.update(id, { progressMode: 'number', numberStart: 0, numberTarget: 1000 })
    await goals.addUpdate(id, { value: 300 })
    on(TODAY)
    expect(await over('2026-11-02', 'month')).toEqual([{ title: 'Save', moved: 100 }])
    // From 100% of its tasks to 30% of its number. No steps are blamed for it.
    expect(await over(TODAY, 'month')).toEqual([{ title: 'Save', moved: -70 }])
  })

  it('celebrates a goal in the period in which it was completed, and no more once it is reopened', async () => {
    const { goals } = world.data
    on('2026-11-02')
    const id = await goals.create({ title: 'Run', progressMode: 'manual' })
    await goals.update(id, { manualProgress: 40 })
    on('2026-12-02')
    await goals.update(id, { manualProgress: 90 })
    await goals.setStatus(id, 'completed')
    on('2027-02-02', '10:59:00')
    const completed = { title: 'Run', moved: 50, completedOn: '2026-12-02' }
    expect(await over('2026-11-02', 'month')).toEqual([{ title: 'Run', moved: 40 }])
    expect(await over('2026-12-02', 'month')).toEqual([completed])
    expect(await over('2027-01-02', 'month')).toEqual([])
    await goals.archive(id)
    expect(await over('2026-12-02', 'month')).toEqual([completed])

    // A moment later each, because history is read in the order of its moments.
    on('2027-02-02', '11:01:00')
    await goals.unarchive(id)
    on('2027-02-02', '11:02:00')
    await goals.setStatus(id, 'in_progress')
    expect(await over('2026-12-02', 'month')).toEqual([{ title: 'Run', moved: 50 }])
    expect(await over('2027-01-02', 'month')).toEqual([])
    expect(await over('2027-02-02', 'month')).toEqual([{ title: 'Run', moved: 0 }])
  })

  it('takes a moment that lies ahead, on a device whose clock is behind, as today', async () => {
    const { data, store } = world
    const id = await data.goals.create({ title: 'Run' })
    // The server's clock is a day ahead of this device's.
    await store.db.state.update('sync', { offset: 86_400_000 })
    await data.goals.setStatus(id, 'completed')
    expect((await over(TODAY, 'week'))[0]?.completedOn).toBe(TODAY)
  })

  it('keeps an archived goal in the periods in which it was used', async () => {
    const { goals } = world.data
    on('2026-10-05')
    const id = await goals.create({ title: 'Sing', progressMode: 'manual' })
    await goals.update(id, { manualProgress: 20 })
    on('2026-11-10')
    await goals.archive(id)
    on(TODAY)
    expect(await over('2026-10-05', 'month')).toEqual([{ title: 'Sing', moved: 20 }])
    expect(await over('2026-11-20', 'month')).toEqual([{ title: 'Sing', moved: 0 }])
    expect(await over(TODAY, 'month')).toEqual([])
    await goals.trash(id)
    expect(await over('2026-10-05', 'month')).toEqual([])
  })

  it('leaves out what was never begun, and has no number without steps', async () => {
    const { goals, habits } = world.data
    await goals.create({ title: 'One day' })
    const id = await goals.create({ title: 'Habits alone' })
    const habit = await habits.create({
      name: 'Read',
      schedule: { type: 'daily' },
      parent: under(id),
    })
    await habits.tick(habit)
    expect(await over(TODAY, 'week')).toEqual([{ title: 'Habits alone', moved: null }])
  })

  it('shows what was completed first, then what moved furthest', async () => {
    const { goals } = world.data
    const add = async (title: string, manualProgress: number) => {
      const id = await goals.create({ title, progressMode: 'manual' })
      await goals.update(id, { manualProgress })
      return id
    }
    await add('Little', 5)
    await add('Much', 60)
    await goals.setStatus(await add('Finished', 10), 'completed')
    expect((await over(TODAY, 'week')).map(({ title }) => title)).toEqual([
      'Finished',
      'Much',
      'Little',
    ])
  })
})

describe('coming up', () => {
  it('lists open dates of goals and milestones, the soonest first', async () => {
    const { goals, milestones, plans } = world.data
    const goal = await goals.create({ title: 'Goal', targetDate: '2027-01-10' })
    const add = async (title: string, dueDate: Day | undefined, parent: string = goal) =>
      milestones.create({ title, dueDate, parent: under(parent) })
    const under = (id: string) => ({ type: 'goals' as const, id })
    await add('Late', '2026-12-20')
    await add('Undated', undefined)
    await milestones.setStatus(await add('Reached', '2026-12-24'), 'completed')
    await milestones.trash(await add('Trashed', '2026-12-24'))
    await milestones.create({ title: 'Alone', dueDate: '2026-12-28', parent: null })

    const held = await goals.create({ title: 'On hold', targetDate: '2026-12-25' })
    await add('In a goal on hold', '2026-12-25', held)
    await goals.setStatus(held, 'on_hold')
    const old = await goals.create({ title: 'Archived', targetDate: '2026-12-25' })
    await goals.archive(old)
    const plan = await plans.create({ title: 'Plan', parent: { type: 'goals', id: goal } })
    await milestones.create({
      title: 'In a cancelled plan',
      dueDate: '2026-12-26',
      parent: { type: 'plans', id: plan },
    })
    await plans.setStatus(plan, 'cancelled')

    const list = await world.data.progressWork.comingUp()
    expect(list.map(({ title, day }) => `${day} ${title}`)).toEqual([
      '2026-12-20 Late',
      '2026-12-28 Alone',
      '2027-01-10 Goal',
    ])
  })
})

describe('moods', () => {
  it('leaves gaps, and counts only days that ended since the first check-in', async () => {
    const { checkIns, progressWork } = world.data
    const week = span(TODAY, 'week')
    expect(await progressWork.moods(week)).toBeNull()
    on('2026-12-19')
    await checkIns.saveMorning({ topTaskIds: [] })
    on('2026-12-20')
    await checkIns.saveEvening({ mood: 2 })
    on('2026-12-22')
    await checkIns.saveEvening({ mood: 5 })
    on(TODAY)
    // Monday and Tuesday have ended. Today has only its morning.
    await checkIns.saveMorning({ topTaskIds: [] })
    expect(await progressWork.moods(week)).toEqual({
      days: [{ day: '2026-12-22', mood: 5 }],
      checkedIn: { count: 1, of: 2 },
    })
    await checkIns.saveEvening({ mood: 3 })
    expect((await progressWork.moods(week))?.checkedIn).toEqual({ count: 2, of: 3 })
    // December from the 20th, the first day with a mood.
    expect((await progressWork.moods(span(TODAY, 'month')))?.checkedIn).toEqual({ count: 3, of: 4 })
  })
})
