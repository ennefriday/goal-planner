import type { ReminderSlot } from '@goalwren/domain'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyReminders,
  askForReminders,
  clearReminders,
  forServer,
  onReminderAction,
  openExactAlarmSettings,
  type Reminder,
  reminderAccess,
  scheduleReminder,
} from './reminders'

const platform = vi.hoisted(() => ({ name: 'android' }))
const plugin = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  checkExactNotificationSetting: vi.fn(),
  changeExactNotificationSetting: vi.fn(),
  listChannels: vi.fn(),
  createChannel: vi.fn(),
  registerActionTypes: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  cancelAll: vi.fn(),
  removeDeliveredNotificationsById: vi.fn(),
  removeAllDeliveredNotifications: vi.fn(),
  getPending: vi.fn(),
  addListener: vi.fn(),
}))

vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => platform.name } }))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }))

const soon = () => new Date(Date.now() + 60_000)
const slot: ReminderSlot = { type: 'habit', id: 'h1', day: '2026-12-23', time: '06:00' }
const about = (type: ReminderSlot['type'], id?: string): ReminderSlot => ({
  type,
  ...(id && { id }),
  day: '2026-12-23',
  time: '08:00',
})
const silenced = (...ids: string[]) =>
  plugin.listChannels.mockResolvedValue({ channels: ids.map((id) => ({ id, importance: 0 })) })
const reminder = (at = soon(), change: Partial<Reminder> = {}): Reminder => ({
  id: 7,
  title: 'Read',
  body: 'Ten pages',
  at,
  slots: [slot],
  ...change,
})
const sent = () => plugin.schedule.mock.calls[0]?.[0].notifications[0]

beforeEach(() => {
  vi.resetAllMocks()
  platform.name = 'android'
  plugin.checkPermissions.mockResolvedValue({ display: 'granted' })
  plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' })
  plugin.listChannels.mockResolvedValue({ channels: [] })
})

describe('access', () => {
  it('reports what is allowed', async () => {
    expect(await reminderAccess()).toEqual({
      supported: true,
      notifications: 'on',
      exact: true,
      silenced: [],
    })
  })

  it.each([
    ['prompt', 'ask'],
    ['prompt-with-rationale', 'ask'],
    ['denied', 'off'],
  ])('reads the permission %s as %s', async (display, expected) => {
    plugin.checkPermissions.mockResolvedValue({ display })
    expect((await reminderAccess()).notifications).toBe(expected)
  })

  it('names the types that the user silenced on the phone, and is off once that is all of them', async () => {
    silenced('reminders', 'morning')
    expect(await reminderAccess()).toMatchObject({
      notifications: 'on',
      silenced: ['habits', 'morning'],
    })
    silenced('reminders', 'tasks', 'morning', 'deadlines', 'evening', 'review')
    expect((await reminderAccess()).notifications).toBe('off')
  })

  it('asks the phone, then reports the answer', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' })
    expect((await askForReminders()).notifications).toBe('off')
    expect(plugin.requestPermissions).toHaveBeenCalledOnce()
  })

  it('opens the exact time setting, then reports the answer', async () => {
    plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' })
    expect((await openExactAlarmSettings()).exact).toBe(false)
    expect(plugin.changeExactNotificationSetting).toHaveBeenCalledOnce()
  })
})

describe('scheduling', () => {
  it('sends an exact reminder about a habit on the channel that was always there', async () => {
    const at = soon()
    expect(await scheduleReminder(reminder(at))).toEqual({ ok: true, exact: true })
    expect(plugin.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'reminders', name: 'Habits and routines', importance: 4 }),
    )
    expect(sent()).toMatchObject({
      channelId: 'reminders',
      actionTypeId: 'reminder',
      isExactNotification: true,
      schedule: { at, allowWhileIdle: true },
      id: 7,
      largeBody: 'Ten pages',
      extra: { at: at.toISOString(), slots: [slot], exact: true, channel: 'reminders' },
    })
  })

  it.each([
    ['a habit', [slot], ['done', 'snooze']],
    ['a task', [about('task', 't1')], ['done', 'snooze']],
    ['the test', [], ['done', 'snooze']],
    ['several habits', [slot, about('habit', 'h2')], ['snooze']],
    ['a routine', [about('routine', 'r1')], ['snooze']],
    ['the general one', [about('general')], ['snooze']],
    ['the evening', [about('general'), about('evening')], ['snooze']],
    ['the last one', [about('paused')], undefined],
  ])('gives %s the right buttons', async (_, slots, expected) => {
    await scheduleReminder(reminder(soon(), { slots }))
    const types = plugin.registerActionTypes.mock.calls[0]?.[0].types
    const type = types.find(({ id }: { id: string }) => id === sent().actionTypeId)
    expect(type?.actions.map(({ id }: { id: string }) => id)).toEqual(expected)
  })

  it('has a channel for each type, and uses the one it is about', async () => {
    const channelOf = async (...slots: ReminderSlot[]) => {
      plugin.schedule.mockClear()
      await scheduleReminder(reminder(soon(), { slots }))
      return sent().channelId
    }
    expect(await channelOf(about('routine', 'r1'))).toBe('reminders')
    expect(await channelOf(about('task', 't1'))).toBe('tasks')
    expect(await channelOf(about('morning'), about('goal', 'g1'))).toBe('morning')
    expect(await channelOf(about('milestone', 'm1'))).toBe('deadlines')
    expect(await channelOf(about('evening'))).toBe('evening')
    expect(await channelOf(about('review'))).toBe('review')
    const names = plugin.createChannel.mock.calls.slice(0, 6).map(([{ name }]) => name)
    expect(names).toEqual([
      'Habits and routines',
      'Tasks',
      'Morning',
      'Deadlines',
      'Evening check-in',
      'Weekly review',
    ])
  })

  it('takes the next channel when the first is silenced, so nothing else is lost with it', async () => {
    silenced('reminders')
    const channelOf = async (...slots: ReminderSlot[]) => {
      plugin.schedule.mockClear()
      await scheduleReminder(reminder(soon(), { slots }))
      return sent().channelId
    }
    expect(await channelOf(about('general'), about('evening'))).toBe('evening')
    expect(await channelOf(about('paused'))).toBe('tasks')
    expect(await channelOf()).toBe('tasks')
    // This one is what the user silenced.
    expect(await channelOf(slot)).toBe('reminders')
  })

  it('falls back to inexact when exact time is refused', async () => {
    plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' })
    expect(await scheduleReminder(reminder())).toEqual({ ok: true, exact: false })
    expect(sent().isExactNotification).toBe(false)
  })

  it('schedules nothing without permission', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' })
    expect(await scheduleReminder(reminder())).toEqual({ ok: false, reason: 'off' })
    expect(plugin.schedule).not.toHaveBeenCalled()
  })

  it.each([new Date(Date.now() - 1000), new Date('nonsense')])('refuses %s', async (at) => {
    expect(await scheduleReminder(reminder(at))).toEqual({ ok: false, reason: 'past' })
    expect(plugin.schedule).not.toHaveBeenCalled()
  })

  it('reports a plugin error instead of throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    plugin.schedule.mockRejectedValue(new Error('no'))
    expect(await scheduleReminder(reminder())).toEqual({ ok: false, reason: 'failed' })
  })
})

/** Keeps records the way the Android plugin does: a reminder that came stays listed until it is removed. */
function phone() {
  type Stored = { id: number; title: string; body: string; extra: { at: string } }
  const records = new Map<number, Stored & { isExactNotification: boolean }>()
  plugin.getPending.mockImplementation(async () => ({
    notifications: [...records.values()].map((record) => JSON.parse(JSON.stringify(record))),
  }))
  plugin.schedule.mockImplementation(async ({ notifications }) => {
    for (const each of notifications) records.set(each.id, each)
  })
  plugin.cancel.mockImplementation(async ({ notifications }) => {
    for (const { id } of notifications) {
      if (Date.parse(records.get(id)?.extra.at ?? '') > Date.now()) records.delete(id)
    }
  })
  plugin.removeDeliveredNotificationsById.mockImplementation(async ({ ids }) => {
    for (const id of ids) records.delete(id)
  })
  return records
}

describe('applying a plan', () => {
  const minutes = (count: number) => new Date(Date.now() + count * 60_000)
  const needed = () => true
  const scheduled = () =>
    plugin.schedule.mock.calls.flatMap(([{ notifications }]) =>
      notifications.map(({ id }: Reminder) => id),
    )
  let records: ReturnType<typeof phone>
  let apply: typeof applyReminders
  const later = (count: number, id = count) => reminder(minutes(count), { id })

  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T05:00:00Z') })
    records = phone()
    // A fresh copy is an app that has just started.
    vi.resetModules()
    apply = (await import('./reminders')).applyReminders
    return () => vi.useRealTimers()
  })

  it('sends only what is new or different, in one call', async () => {
    const [one, two, three] = [later(1), later(2), later(3)]
    await apply([one, two], needed)
    expect(scheduled()).toEqual([1, 2])
    plugin.schedule.mockClear()

    await apply([one, two], needed)
    expect(plugin.schedule).not.toHaveBeenCalled()
    expect(plugin.cancel).not.toHaveBeenCalled()

    await apply([one, { ...two, title: 'Read more' }, three], needed)
    expect(plugin.schedule).toHaveBeenCalledOnce()
    expect(scheduled()).toEqual([2, 3])
  })

  it('cancels what is no longer planned, and leaves the test reminder', async () => {
    await scheduleReminder(reminder(minutes(5), { id: 99, slots: [] }))
    await apply([later(1), later(2)], needed)
    await apply([later(2)], needed)
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] })
    expect([...records.keys()]).toEqual([99, 2])
  })

  it('sets everything once more after the app starts, in case the phone lost it', async () => {
    const plan = [later(1), later(2)]
    await apply(plan, needed)
    vi.resetModules()
    plugin.schedule.mockClear()
    await (await import('./reminders')).applyReminders(plan, needed)
    expect(scheduled()).toEqual([1, 2])
  })

  it('sets everything again when exact time is allowed or taken away', async () => {
    const plan = [later(1)]
    await apply(plan, needed)
    plugin.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' })
    await apply(plan, needed)
    expect(scheduled()).toEqual([1, 1])
    expect(records.get(1)?.isExactNotification).toBe(false)
  })

  it('takes away a reminder on the screen once its habit is done, also one still on its way', async () => {
    const read = { ...slot, id: 'read' }
    await apply([later(1), { ...later(2), slots: [read] }], needed)
    vi.setSystemTime(minutes(3))
    await apply([], needed)
    expect([...records.keys()]).toEqual([1, 2])
    await apply([], ([each]) => each?.id === 'read')
    expect(plugin.cancel).toHaveBeenLastCalledWith({ notifications: [{ id: 1 }] })
    expect(plugin.removeDeliveredNotificationsById).toHaveBeenCalledWith({ ids: [1] })
    expect([...records.keys()]).toEqual([2])
  })

  it('without permission sets nothing and asks nothing, but still cancels', async () => {
    await apply([later(1)], needed)
    plugin.checkPermissions.mockResolvedValue({ display: 'prompt' })
    await apply([later(2)], needed)
    expect(records.size).toBe(0)
    expect(scheduled()).toEqual([1])
    expect(plugin.requestPermissions).not.toHaveBeenCalled()
  })

  it('sets one again on another channel once its own is silenced', async () => {
    const evening = [{ ...later(1), slots: [about('general'), about('evening')] }]
    await apply(evening, needed)
    silenced('reminders')
    await apply(evening, needed)
    const channels = plugin.schedule.mock.calls.map(
      ([
        {
          notifications: [one],
        },
      ]) => one.channelId,
    )
    expect(channels).toEqual(['reminders', 'evening'])
  })

  it('knows the reminders that an older version of the app left on the phone', async () => {
    const old = (id: number, count: number, of: object) => {
      const extra = { at: minutes(count).toISOString(), exact: true, slot: of }
      records.set(id, { id, title: 'Pray', body: '', extra, isExactNotification: true })
    }
    const time = { day: '2026-12-23', time: '06:00' }
    old(1, -5, { habitId: 'h1', ...time })
    old(2, -5, { habitId: null, routineId: 'r1', ...time })
    old(3, 5, { habitId: null, ...time })
    const asked = vi.fn((slots: readonly ReminderSlot[]) => slots[0]?.type === 'routine')
    await apply([], asked)
    expect(asked.mock.calls.map(([slots]) => slots)).toEqual([
      [{ type: 'habit', id: 'h1', ...time }],
      [{ type: 'routine', id: 'r1', ...time }],
    ])
    expect([...records.keys()]).toEqual([2])
  })

  it('leaves out what became due while it worked', async () => {
    await apply([later(-1), later(1)], needed)
    expect(scheduled()).toEqual([1])
  })
})

it('looks the same when the server sends it', async () => {
  const evening = [about('general'), about('evening')]
  for (const slots of [[slot], evening, [about('paused')]]) {
    const one = reminder(soon(), { slots })
    plugin.schedule.mockClear()
    await scheduleReminder(one)
    const { id, title, body, channelId, actionTypeId, extra } = sent()
    const pushed = forServer(one, [])
    expect(pushed).toEqual({
      id,
      title,
      body,
      at: extra.at,
      category: channelId,
      ...(actionTypeId && { buttons: actionTypeId }),
      slots: extra.slots,
    })
  }
  expect(forServer(reminder(soon(), { slots: evening }), ['habits']).category).toBe('evening')
})

it('signing out removes everything, set or on the screen', async () => {
  await clearReminders()
  expect(plugin.cancelAll).toHaveBeenCalledOnce()
  expect(plugin.removeAllDeliveredNotifications).toHaveBeenCalledOnce()
})

describe('actions', () => {
  it.each([
    ['done', 'done'],
    ['snooze', 'snooze'],
    ['tap', 'open'],
  ])('passes on %s as %s', (actionId, action) => {
    plugin.addListener.mockResolvedValue({ remove: vi.fn() })
    const heard = vi.fn()
    onReminderAction(heard)
    const at = soon()
    plugin.addListener.mock.calls[0]?.[1]({
      actionId,
      notification: {
        id: 7,
        title: 'Read',
        body: 'Ten pages',
        extra: { at: at.toISOString(), slots: [slot] },
      },
    })
    expect(heard).toHaveBeenCalledWith({ ...reminder(at), action })
  })

  it('stops listening when asked', async () => {
    const remove = vi.fn()
    plugin.addListener.mockResolvedValue({ remove })
    onReminderAction(() => {})()
    await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce())
  })
})

describe.each(['web', 'ios'])('on %s', (name) => {
  it('reports not supported and never calls the plugin', async () => {
    platform.name = name
    expect((await reminderAccess()).supported).toBe(false)
    expect((await askForReminders()).supported).toBe(false)
    expect((await openExactAlarmSettings()).supported).toBe(false)
    expect(await scheduleReminder(reminder())).toEqual({ ok: false, reason: 'unsupported' })
    await applyReminders([reminder()], () => false)
    await clearReminders()
    onReminderAction(() => {})()
    for (const call of Object.values(plugin)) expect(call).not.toHaveBeenCalled()
  })
})
