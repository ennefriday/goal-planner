import { NOTIFY_DEFAULTS, QUIET_DEFAULT } from '@goalwren/domain'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-24T08:00:00Z')
})
afterEach(() => world.data.close())

it('has what applies until the user chooses, and changes one thing at a time', async () => {
  const { notificationSettings: settings } = world.data
  expect(await settings.all()).toEqual(NOTIFY_DEFAULTS)
  await settings.update('morning', { time: '06:30' })
  await settings.update('morning', { enabled: false })
  await settings.update('evening', { enabled: false })
  await settings.update('habits', { followUps: 9 })
  expect(await settings.all()).toEqual({
    ...NOTIFY_DEFAULTS,
    morning: { enabled: false, time: '06:30' },
    evening: { enabled: false, time: '20:00' },
    habits: { enabled: true, time: '20:00', followUps: 2 },
  })
})

it('keeps the quiet hours apart from the main switch', async () => {
  const { notificationSettings: settings } = world.data
  await settings.update('all', { enabled: false })
  await settings.setQuiet(QUIET_DEFAULT)
  expect(await settings.all()).toMatchObject({ enabled: false, quiet: QUIET_DEFAULT })
  await expect(settings.setQuiet({ from: '08:00', to: '08:00' })).rejects.toThrow('two different')
  await settings.setQuiet(null)
  expect((await settings.all()).quiet).toBeNull()
})

it('stops habit reminders by either switch', async () => {
  const { notificationSettings: settings } = world.data
  await settings.update('habits', { enabled: false })
  expect((await settings.reminders()).enabled).toBe(false)
  await settings.update('habits', { enabled: true })
  await settings.update('all', { enabled: false })
  expect((await settings.reminders()).enabled).toBe(false)
})

it('keeps when a task reminds, and a copied goal leaves chosen moments behind', async () => {
  const { data } = world
  const goal = await data.goals.create({ title: 'Move house' })
  const parent = { type: 'goals', id: goal } as const
  await data.tasks.create({ title: 'Pack', parent, remind: '1h' })
  await data.tasks.create({
    title: 'Call',
    parent,
    remind: 'chosen',
    reminderAt: '2026-12-25T09:00:00Z',
  })
  await expect(data.tasks.create({ title: 'No', remind: 'soon' as '1h' })).rejects.toThrow()
  await data.goals.duplicate(goal)
  const tasks = await world.store.db.tasks.toArray()
  const of = (title: string) => tasks.filter((task) => task.title === title)
  expect(of('Pack').map(({ remind }) => remind)).toEqual(['1h', '1h'])
  expect(
    of('Call')
      .map(({ remind, reminderAt }) => [remind, reminderAt])
      .sort(),
  ).toEqual(
    [
      ['chosen', '2026-12-25T09:00:00.000Z'],
      [null, null],
    ].sort(),
  )
})
