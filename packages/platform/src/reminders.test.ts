import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  askForReminders,
  cancelReminder,
  onReminderAction,
  openExactAlarmSettings,
  pendingReminders,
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
  getPending: vi.fn(),
  addListener: vi.fn(),
}))

vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => platform.name } }))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }))

const soon = () => new Date(Date.now() + 60_000)
const reminder = (at = soon()) => ({ id: 'a', title: 'Read', body: 'Ten pages', at, itemId: 'h1' })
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
    expect(await reminderAccess()).toEqual({ supported: true, notifications: 'on', exact: true })
  })

  it.each([
    ['prompt', 'ask'],
    ['prompt-with-rationale', 'ask'],
    ['denied', 'off'],
  ])('reads the permission %s as %s', async (display, expected) => {
    plugin.checkPermissions.mockResolvedValue({ display })
    expect((await reminderAccess()).notifications).toBe(expected)
  })

  it('is off when the user silenced the Reminders channel', async () => {
    plugin.listChannels.mockResolvedValue({ channels: [{ id: 'reminders', importance: 0 }] })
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
  it('sends an exact reminder on the Reminders channel', async () => {
    const at = soon()
    expect(await scheduleReminder(reminder(at))).toEqual({ ok: true, exact: true })
    expect(plugin.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'reminders', name: 'Reminders', importance: 4 }),
    )
    expect(sent()).toMatchObject({
      channelId: 'reminders',
      actionTypeId: 'reminder',
      isExactNotification: true,
      schedule: { at, allowWhileIdle: true },
      extra: { reminderId: 'a', itemId: 'h1', at: at.toISOString() },
    })
  })

  it('uses the same 32-bit number for the same id, so repeats replace', async () => {
    await scheduleReminder(reminder())
    await cancelReminder('a')
    const { id } = sent()
    expect(Number.isInteger(id) && id > 0 && id <= 2147483647).toBe(true)
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id }] })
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

  it('lists only reminders still to come', async () => {
    const entry = (reminderId: string, at: Date) => ({
      id: 1,
      title: 'Read',
      body: '',
      extra: { reminderId, itemId: 'h1', at: at.toISOString() },
    })
    plugin.getPending.mockResolvedValue({
      notifications: [entry('old', new Date(Date.now() - 1000)), entry('new', soon())],
    })
    expect((await pendingReminders()).map((each) => each.id)).toEqual(['new'])
  })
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
        title: 'Read',
        body: 'Ten pages',
        extra: { reminderId: 'a', itemId: 'h1', at: at.toISOString() },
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
    await cancelReminder('a')
    expect(await pendingReminders()).toEqual([])
    onReminderAction(() => {})()
    for (const call of Object.values(plugin)) expect(call).not.toHaveBeenCalled()
  })
})
