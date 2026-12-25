import { NOTIFY_DEFAULTS, type ReminderFacts } from '@goalwren/domain'
import type { Reminder } from '@goalwren/platform/reminders'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => ({
  applyReminders: vi.fn(),
  askForReminders: vi.fn(),
  clearReminders: vi.fn(),
  openExactAlarmSettings: vi.fn(),
  reminderAccess: vi.fn(),
  scheduleReminder: vi.fn(),
  SNOOZE_MINUTES: 10,
}))
vi.mock('@goalwren/platform/reminders', () => phone)
const notes = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => notes.get(key) ?? null,
  setItem: (key: string, value: string) => notes.set(key, value),
})

const facts = (...names: string[]): ReminderFacts => ({
  habits: names.map((name) => ({
    id: name,
    name,
    times: [],
    history: {
      firstDay: '2026-12-01',
      versions: [{ type: 'daily', startsOn: '2026-12-01', weekStart: 'monday' }],
      pauses: [],
      logs: [],
    },
  })),
  routines: [],
  tasks: [],
  lateTasks: 0,
  deadlines: [],
  checkIns: [],
  firstUse: null,
  weekStart: 'monday',
  settings: { ...NOTIFY_DEFAULTS, evening: { enabled: false, time: '20:00' } },
  dayEndsAt: 0,
})
/** What each pass told the phone about the nearest reminder. */
const passes = () => phone.applyReminders.mock.calls.map(([plan]) => (plan as Reminder[])[0]?.body)

let app: typeof import('./replan')
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T05:00:00Z') })
  vi.resetModules()
  vi.resetAllMocks()
  notes.clear()
  phone.applyReminders.mockResolvedValue(undefined)
  phone.clearReminders.mockResolvedValue(undefined)
  app = await import('./replan')
  app.startPlanning()
})

describe('planning again', () => {
  it('puts quick ticks into one pass, with the last facts', async () => {
    app.replan(facts('Read', 'Walk', 'Stretch'))
    app.replan(facts('Read', 'Walk'))
    expect(phone.applyReminders).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    expect(passes()).toEqual(['Read and Walk.'])
    await vi.advanceTimersByTimeAsync(5000)
    expect(passes()).toHaveLength(1)
  })

  it('is not put off for ever by steady ticking', async () => {
    for (let n = 0; n < 10; n++) {
      app.replan(facts('Read'))
      await vi.advanceTimersByTimeAsync(100)
    }
    expect(passes().length).toBeGreaterThanOrEqual(2)
  })

  it('takes everything away on a computer that shouldn’t remind, until it should', async () => {
    app.replan(facts('Read'), true)
    await vi.advanceTimersByTimeAsync(300)
    app.replan(facts('Read'), false)
    await vi.advanceTimersByTimeAsync(300)
    // Also when something else asks for a pass, such as coming back to the app.
    app.replan()
    await vi.advanceTimersByTimeAsync(300)
    app.replan(facts('Read'), true)
    await vi.advanceTimersByTimeAsync(300)
    expect(passes()).toEqual(['Still open today.', undefined, undefined, 'Still open today.'])
    const isNeeded = phone.applyReminders.mock.calls[1]?.[1]
    expect(isNeeded([{ type: 'habit', id: 'Read', day: '2026-12-23', time: '20:00' }])).toBe(false)
  })

  it('runs one pass at a time, and catches up after a slow one', async () => {
    let finish = () => {}
    phone.applyReminders.mockImplementationOnce(() => new Promise<void>((done) => (finish = done)))
    app.replan(facts('Read', 'Walk'))
    await vi.advanceTimersByTimeAsync(300)
    app.replan(facts('Read', 'Run'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(passes()).toEqual(['Read and Walk.'])
    finish()
    await vi.advanceTimersByTimeAsync(0)
    expect(passes()).toEqual(['Read and Walk.', 'Read and Run.'])
  })

  it('goes on after a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    phone.applyReminders.mockRejectedValueOnce(new Error('no'))
    app.replan(facts('Read'))
    await vi.advanceTimersByTimeAsync(300)
    app.replan()
    await vi.advanceTimersByTimeAsync(300)
    expect(passes()).toHaveLength(2)
  })

  it('does a waiting pass at once when the app is put away', async () => {
    app.replanNow()
    app.replan(facts('Read', 'Walk'))
    app.replanNow()
    await vi.advanceTimersByTimeAsync(0)
    expect(passes()).toHaveLength(1)
  })
})

describe('signing out', () => {
  it('removes everything after the pass in progress, and plans nothing until the next start', async () => {
    let finish = () => {}
    phone.applyReminders.mockImplementationOnce(() => new Promise<void>((done) => (finish = done)))
    app.replan(facts('Read'))
    await vi.advanceTimersByTimeAsync(300)
    app.replan(facts('Walk'))
    const removed = app.removeReminders()
    await vi.advanceTimersByTimeAsync(1000)
    expect(phone.clearReminders).not.toHaveBeenCalled()
    finish()
    await removed
    expect(phone.clearReminders).toHaveBeenCalledOnce()

    // The screen may still be there for a moment.
    app.replan(facts('Walk'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(phone.applyReminders).toHaveBeenCalledOnce()

    app.startPlanning()
    app.replan(facts('Walk'))
    await vi.advanceTimersByTimeAsync(300)
    expect(phone.applyReminders).toHaveBeenCalledTimes(2)
  })
})

describe('offering reminders from the habit form', () => {
  it('asks the first time only', async () => {
    phone.reminderAccess.mockResolvedValue({ notifications: 'ask' })
    await app.offerReminders()
    await app.offerReminders()
    expect(phone.askForReminders).toHaveBeenCalledOnce()
  })

  it.each(['on', 'off'])('asks nothing when notifications are %s', async (notifications) => {
    phone.reminderAccess.mockResolvedValue({ notifications })
    await app.offerReminders()
    expect(phone.askForReminders).not.toHaveBeenCalled()
  })

  it('plans again after the answer, and never fails the form', async () => {
    app.replan(facts('Read'))
    await vi.advanceTimersByTimeAsync(300)
    phone.reminderAccess.mockResolvedValue({ notifications: 'ask' })
    await app.offerReminders()
    await vi.advanceTimersByTimeAsync(300)
    expect(passes()).toHaveLength(2)

    vi.spyOn(console, 'error').mockImplementation(() => {})
    phone.reminderAccess.mockRejectedValue(new Error('no'))
    notes.clear()
    await expect(app.offerReminders()).resolves.toBeUndefined()
  })
})
