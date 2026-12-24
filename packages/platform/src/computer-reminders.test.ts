// @vitest-environment happy-dom
import type { ReminderSlot } from '@goalwren/domain'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyReminders,
  clearReminders,
  onReminderAction,
  openNotificationSettings,
  type Reminder,
  reminderAccess,
  remindersSupported,
  scheduleReminder,
} from './reminders'

type Mark = { id: number; key: string }
type Sent = Mark & { at: number; title: string; buttons: string; snooze: string }

/** What Windows holds, and the native part of the app in front of it. */
const windows = { allowed: true, set: [] as Sent[], shown: [] as Mark[], calls: [] as string[] }
const isIn = (marks: Mark[], one: Mark) =>
  marks.some(({ id, key }) => id === one.id && key === one.key)
let page: { onmessage: (tap: object) => void } | undefined

const commands: Record<string, (given: never) => unknown> = {
  reminders_allowed: () => windows.allowed,
  reminders_kept: () => ({
    set: windows.set.map(({ id, key }) => ({ id, key })),
    shown: windows.shown,
  }),
  reminders_change: ({ set, remove }: { set: Sent[]; remove: Mark[] }) => {
    windows.set = [...windows.set, ...set].filter((each) => !isIn(remove, each))
    windows.shown = windows.shown.filter((each) => !isIn(remove, each))
  },
  reminders_clear: () => {
    windows.set = []
    windows.shown = []
  },
  reminders_follow: (given: { page: typeof page }) => {
    page = given.page
  },
  reminders_settings: () => undefined,
}
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (name: string, given: never) => {
    windows.calls.push(name)
    return commands[name]?.(given)
  }),
  Channel: class {
    constructor(public onmessage: (tap: object) => void) {}
  },
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'web' } }))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {} }))

const NOW = new Date('2026-12-23T05:00:00Z')
const slot = (type: ReminderSlot['type'], id?: string): ReminderSlot => ({
  type,
  ...(id && { id }),
  day: '2026-12-23',
  time: '06:00',
})
const reminder = (id: number, minutes: number, change: Partial<Reminder> = {}): Reminder => ({
  id,
  title: 'Pray',
  body: 'It’s time.',
  at: new Date(NOW.getTime() + minutes * 60_000),
  slots: [slot('habit', 'h1')],
  ...change,
})
const needed = () => true
/** Its time comes. */
const show = (id: number) => {
  const found = windows.set.find((each) => each.id === id)
  if (!found) throw new Error(`${id} is not set`)
  windows.set = windows.set.filter((each) => each !== found)
  windows.shown.push({ id, key: found.key })
  return found.key
}
const numbers = (marks: Mark[]) => marks.map(({ id }) => id).sort()

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.stubGlobal('isTauri', true)
  localStorage.clear()
  Object.assign(windows, { allowed: true, set: [], shown: [], calls: [] })
  page = undefined
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('what Windows allows', () => {
  it('has no question to ask, and is always on time', async () => {
    expect(remindersSupported()).toBe(true)
    expect(await reminderAccess()).toEqual({
      supported: true,
      notifications: 'on',
      exact: true,
      silenced: [],
    })
  })

  it('says so when it is blocked, and opens the page to change that', async () => {
    windows.allowed = false
    expect((await openNotificationSettings()).notifications).toBe('off')
    expect(windows.calls).toContain('reminders_settings')
    expect(await scheduleReminder(reminder(1, 5))).toEqual({ ok: false, reason: 'off' })
    await applyReminders([reminder(1, 5)], needed)
    expect(windows.set).toEqual([])
  })
})

describe('the plan', () => {
  it('sets what is ahead, with a number, a time and the right buttons', async () => {
    await applyReminders(
      [
        reminder(1, 5),
        reminder(2, 6, { slots: [slot('habit', 'h1'), slot('habit', 'h2')] }),
        reminder(3, 7, { slots: [slot('paused')] }),
        reminder(4, -1),
      ],
      needed,
    )
    expect(windows.set).toMatchObject([
      { id: 1, title: 'Pray', at: NOW.getTime() + 300_000, buttons: 'one' },
      { id: 2, buttons: 'several', snooze: 'Snooze 10 min' },
      { id: 3, buttons: 'none' },
    ])
    for (const { key } of windows.set) expect(key).toMatch(/^[0-9a-f]{32}$/)
    expect(new Set(windows.set.map(({ key }) => key)).size).toBe(3)
  })

  it('changes only what differs', async () => {
    await applyReminders([reminder(1, 5), reminder(2, 6), reminder(3, 7)], needed)
    const [first] = windows.set
    windows.calls = []
    await applyReminders([reminder(1, 5), reminder(2, 6), reminder(3, 7)], needed)
    expect(windows.calls).not.toContain('reminders_change')
    await applyReminders([reminder(1, 5), reminder(2, 9)], needed)
    expect(numbers(windows.set)).toEqual([1, 2])
    expect(windows.set.find(({ id }) => id === 1)).toEqual(first)
    expect(windows.set.find(({ id }) => id === 2)?.at).toBe(NOW.getTime() + 540_000)
  })

  it('sets again what Windows has lost', async () => {
    await applyReminders([reminder(1, 5)], needed)
    windows.set = []
    await applyReminders([reminder(1, 5)], needed)
    expect(numbers(windows.set)).toEqual([1])
  })

  it('takes what is over out of the notification centre, and leaves the rest', async () => {
    const other = { slots: [slot('habit', 'h2')] }
    await applyReminders([reminder(1, 1), reminder(2, 1, other)], needed)
    show(1)
    show(2)
    vi.advanceTimersByTime(120_000)
    await applyReminders([], ([first]) => first?.id === 'h2')
    expect(numbers(windows.shown)).toEqual([2])
  })

  it('leaves a test alone, set and shown', async () => {
    await scheduleReminder(reminder(8, 1, { slots: [] }))
    await scheduleReminder(reminder(9, 30, { slots: [] }))
    show(8)
    await applyReminders([], () => false)
    expect([numbers(windows.shown), numbers(windows.set)]).toEqual([[8], [9]])
  })

  it('keeps a test that is sent during a pass', async () => {
    const pass = applyReminders([reminder(1, 5)], needed)
    await Promise.all([pass, scheduleReminder(reminder(9, 30, { slots: [] }))])
    await applyReminders([reminder(1, 5)], needed)
    expect(numbers(windows.set)).toEqual([1, 9])
  })
})

describe('a click', () => {
  const heard = () => {
    const taps = vi.fn()
    const stop = onReminderAction(taps)
    return { taps, stop }
  }

  it('says what it was about', async () => {
    const { taps } = heard()
    await applyReminders([reminder(1, 1)], needed)
    const key = show(1)
    page?.onmessage({ action: 'done', key })
    expect(taps).toHaveBeenCalledExactlyOnceWith({ ...reminder(1, 1), action: 'done' })
  })

  it('still does while a pass has already seen that the notification is gone', async () => {
    const { taps } = heard()
    await applyReminders([reminder(1, 1)], needed)
    const key = show(1)
    windows.shown = []
    vi.advanceTimersByTime(3 * 24 * 60 * 60_000)
    await applyReminders([], needed)
    page?.onmessage({ action: 'open', key })
    expect(taps).toHaveBeenCalledOnce()
  })

  it('does nothing with a key that was made up, dropped, or of someone who signed out', async () => {
    const { taps } = heard()
    page?.onmessage({ action: 'done', key: 'f'.repeat(32) })
    await applyReminders([reminder(1, 5), reminder(2, 6)], needed)
    const keyOf = (id: number) => windows.set.find((each) => each.id === id)?.key
    const [first, second] = [keyOf(1), keyOf(2)]
    await applyReminders([reminder(2, 6)], needed)
    page?.onmessage({ action: 'done', key: first })
    await clearReminders()
    page?.onmessage({ action: 'done', key: second })
    expect(taps).not.toHaveBeenCalled()
    expect(windows.set).toEqual([])
  })

  it('is no longer heard after stopping', async () => {
    const { taps, stop } = heard()
    await applyReminders([reminder(1, 1)], needed)
    stop()
    page?.onmessage({ action: 'open', key: show(1) })
    expect(taps).not.toHaveBeenCalled()
  })
})

it('takes away what an earlier user of this computer left', async () => {
  const key = 'a'.repeat(32)
  windows.set = [{ id: 5, key, at: 0, title: 'Theirs', buttons: 'one', snooze: '' }]
  windows.shown = [{ id: 6, key }]
  await applyReminders([reminder(1, 5)], needed)
  expect([numbers(windows.set), windows.shown]).toEqual([[1], []])
})
