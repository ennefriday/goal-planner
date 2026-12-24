import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const TODAY = '2026-12-23' // a Wednesday
let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(`${TODAY}T11:00:00Z`)
})

/** Later edits need a later clock. */
const later = (minutes: number) => {
  world.clock.now = new Date(Date.parse(world.clock.now) + minutes * 60_000).toISOString()
}
const add = (title: string, more = {}) => {
  later(1)
  return world.data.tasks.create({ title, ...more })
}
const groups = async (keep?: string[]) =>
  Object.fromEntries(
    (await world.data.tasks.groups(keep)).map(({ group, items }) => [
      group,
      items.map(({ task }) => task.title),
    ]),
  )

describe('groups', () => {
  it('sorts unfinished tasks by date, and follows the start of the week', async () => {
    await add('Some day')
    await add('Sunday', { dueDate: '2026-12-27' })
    await add('Tomorrow', { dueDate: '2026-12-24' })
    await add('Now', { dueDate: TODAY })
    await add('Late', { dueDate: '2026-12-22' })
    await world.data.tasks.cancel(await add('Cancelled'))
    await world.data.tasks.trash(await add('Trashed'))
    expect(await groups()).toEqual({
      overdue: ['Late'],
      today: ['Now'],
      week: ['Tomorrow', 'Sunday'],
      later: [],
      none: ['Some day'],
    })
    await world.data.profile.update({ weekStart: 'sunday' })
    expect(await groups()).toMatchObject({ week: ['Tomorrow'], later: ['Sunday'] })
  })

  it('keeps a task in its place right after it was done, if asked to', async () => {
    const [id] = [await add('One', { dueDate: TODAY }), await add('Two', { dueDate: TODAY })]
    await world.data.tasks.complete(id)
    expect(await groups([id])).toMatchObject({ today: ['One', 'Two'] })
    expect(await groups()).toMatchObject({ today: ['Two'] })
  })
})

describe('move', () => {
  it('keeps the own order, and new tasks come after it', async () => {
    const { tasks } = world.data
    const [a, b, c] = [await add('A'), await add('B'), await add('C')]
    await tasks.move(c, [c, a, b])
    expect(await groups()).toMatchObject({ none: ['C', 'A', 'B'] })
    await add('D')
    await tasks.move(a, [c, b, a])
    expect(await groups()).toMatchObject({ none: ['C', 'B', 'A', 'D'] })
  })

  it('sends only what moved', async () => {
    const [a, b, c] = [await add('A'), await add('B'), await add('C')]
    await world.data.tasks.move(c, [a, b, c])
    const before = (await world.queued('tasks')).length
    await world.data.tasks.move(c, [a, c, b])
    const queued = await world.queued('tasks')
    // It joins the unsent change of the same task, so at most one more waits.
    expect(queued.length - before).toBeLessThanOrEqual(1)
    expect(await groups()).toMatchObject({ none: ['A', 'C', 'B'] })
  })

  it('leaves the order again when the date changes', async () => {
    const { tasks } = world.data
    const [a, b] = [await add('A', { dueDate: TODAY }), await add('B', { dueDate: TODAY })]
    await add('Soon', { dueDate: '2027-01-02' })
    await tasks.move(b, [b, a])
    await tasks.update(b, { dueDate: '2027-02-01' })
    expect(await groups()).toMatchObject({ later: ['Soon', 'B'] })
    // The same date again is not a change.
    await tasks.move(a, [a])
    await tasks.update(a, { dueDate: TODAY, title: 'A2' })
    expect((await tasks.get(a))?.task.sort).toBe(1)
  })
})

describe('dates and times', () => {
  it('a time needs a date', async () => {
    const { tasks } = world.data
    const wrong = { fields: { dueTime: 'Choose a date first' } }
    await expect(tasks.create({ title: 'Call', dueTime: '15:00' })).rejects.toMatchObject(wrong)
    const id = await add('Call')
    await expect(tasks.update(id, { dueTime: '15:00' })).rejects.toMatchObject(wrong)
    await tasks.update(id, { dueDate: TODAY, dueTime: '15:00' })
    await expect(tasks.update(id, { dueDate: null, dueTime: '16:00' })).rejects.toMatchObject(wrong)
    expect((await tasks.get(id))?.task).toMatchObject({ dueDate: TODAY, dueTime: '15:00' })
  })

  it('without its date the time goes too', async () => {
    const id = await add('Call', { dueDate: TODAY, dueTime: '15:00' })
    await world.data.tasks.update(id, { dueDate: null })
    expect((await world.data.tasks.get(id))?.task).toMatchObject({ dueDate: null, dueTime: null })
  })
})

describe('done', () => {
  it('can be on an earlier day, never on a later one', async () => {
    const { tasks } = world.data
    const id = await add('Call')
    await expect(tasks.complete(id, '2026-12-24')).rejects.toThrow('That day is still to come')
    await tasks.complete(id, '2026-12-22')
    expect((await tasks.get(id))?.task).toMatchObject({
      status: 'done',
      completedDay: '2026-12-22',
    })
  })

  it('lists finished tasks, the latest first', async () => {
    const { tasks } = world.data
    const [a, b, c] = [await add('A'), await add('B'), await add('C')]
    await add('Open')
    for (const id of [b, a]) {
      later(5)
      await tasks.complete(id)
    }
    later(5)
    await tasks.cancel(c)
    const { total, items } = await tasks.finished(2)
    expect(total).toBe(3)
    expect(items.map(({ task }) => task.title)).toEqual(['C', 'A'])
    expect((await tasks.finished(9, [a])).items.map(({ task }) => task.title)).toEqual(['C', 'B'])
  })
})

describe('checklist', () => {
  it('comes with a new task, in the order it was typed', async () => {
    const { tasks } = world.data
    const id = await tasks.create({
      title: 'Pack',
      checklist: [{ title: 'Socks' }, { title: 'Passport', done: true }],
    })
    expect((await tasks.get(id))?.checklist).toMatchObject([
      { title: 'Socks', done: false },
      { title: 'Passport', done: true },
    ])
    await expect(
      tasks.create({ title: 'Pack', checklist: [{ title: ' ' }] }),
    ).rejects.toMatchObject({ fields: { 'checklist.0.title': 'Give it a name' } })
    expect(await tasks.list()).toHaveLength(1)
  })

  it('can be put in order, and an item comes back where it was', async () => {
    const { tasks } = world.data
    const id = await add('Pack')
    const items: string[] = []
    for (const title of ['A', 'B', 'C']) {
      later(1)
      items.push(await tasks.addChecklistItem(id, { title }))
    }
    const [a = '', b = '', c = ''] = items
    const shown = async () => (await tasks.get(id))?.checklist.map(({ title }) => title)
    await tasks.moveChecklistItem(c, [c, a, b])
    expect(await shown()).toEqual(['C', 'A', 'B'])
    await tasks.removeChecklistItem(a)
    expect(await shown()).toEqual(['C', 'B'])
    await tasks.restoreChecklistItem(a)
    expect(await shown()).toEqual(['C', 'A', 'B'])
  })
})

describe('the reminder of a task', () => {
  const EVENING = '2026-12-25T17:00:00.000Z'
  const now = async (id: string) => {
    const { remind, reminderAt } = (await world.data.tasks.get(id))?.task ?? {}
    return { remind, reminderAt }
  }

  it('follows a new date, and the way back restores it', async () => {
    const { tasks } = world.data
    const due = { dueDate: '2026-12-26', dueTime: '09:00' }
    const id = await add('Call', { ...due, remind: 'chosen', reminderAt: EVENING })
    later(1)
    await tasks.update(id, { dueDate: '2026-12-28' })
    expect(await now(id)).toEqual({ remind: 'chosen', reminderAt: '2026-12-27T17:00:00.000Z' })
    later(1)
    await tasks.update(id, { dueDate: TODAY, dueTime: '20:00' })
    expect(await now(id)).toMatchObject({ remind: null })
    later(1)
    await tasks.update(id, { ...due, remind: 'chosen', reminderAt: EVENING })
    expect(await now(id)).toEqual({ remind: 'chosen', reminderAt: EVENING })
  })

  it('is the usual one once there is no time to count back from', async () => {
    const id = await add('Pay', { dueDate: '2026-12-26', dueTime: '09:00', remind: '1h' })
    later(1)
    await world.data.tasks.update(id, { title: 'Pay rent' })
    expect(await now(id)).toMatchObject({ remind: '1h' })
    later(1)
    await world.data.tasks.update(id, { dueDate: null })
    expect(await now(id)).toMatchObject({ remind: null })
  })

  it('can’t be chosen in the past for a new task, but an old one can still be changed', async () => {
    const past = { remind: 'chosen', reminderAt: '2026-12-23T10:00:00Z' }
    await expect(add('Late', past)).rejects.toMatchObject({
      fields: { reminderAt: 'That time has passed. Choose a later one.' },
    })
    const id = await add('Call', { remind: 'chosen', reminderAt: '2026-12-23T12:00:00Z' })
    later(120)
    await world.data.tasks.update(id, { title: 'Call home', dueDate: '2026-12-30' })
    expect(await now(id)).toEqual({ remind: 'chosen', reminderAt: '2026-12-23T12:00:00.000Z' })
  })
})
