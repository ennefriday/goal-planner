import type { PushAnswer, PushItem } from '@goalwren/data'
import { NOTIFY_DEFAULTS, type ReminderFacts, type ReminderMoment } from '@goalwren/domain'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => ({
  access: { notifications: 'on', silenced: [] as string[] },
  hasPlay: true,
  /** An iPhone. */
  pushOnly: false,
  give: (_token: string) => {},
  calls: [] as string[],
  followed: vi.fn(),
}))
vi.mock('@goalwren/platform/push', () => ({
  onPushToken: (callback: (token: string) => void) => {
    phone.give = callback
    return () => {}
  },
  registerForPush: async () => {
    phone.calls.push('register')
    return phone.hasPlay
  },
  followPush: phone.followed,
  isPushOnly: () => phone.pushOnly,
  forgetPush: async () => void phone.calls.push('forget'),
  unregisterFromPush: async () => void phone.calls.push('unregister'),
}))
vi.mock('@goalwren/platform/reminders', () => ({
  reminderAccess: async () => phone.access,
  prepareForPush: async () => {},
  forServer: ({ at, ...reminder }: { at: Date }) => ({ ...reminder, at: at.toISOString() }),
}))
const notes = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => notes.get(key) ?? null,
  setItem: (key: string, value: string) => notes.set(key, value),
})
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})
vi.stubGlobal('document', {
  visibilityState: 'visible',
  addEventListener() {},
  removeEventListener() {},
})

const facts = (time = '06:00'): ReminderFacts => ({
  habits: [
    {
      id: 'pray',
      name: 'Pray',
      times: [{ time, followUps: 0 }],
      history: {
        firstDay: '2026-12-01',
        versions: [{ type: 'daily', startsOn: '2026-12-01', weekStart: 'monday' }],
        pauses: [],
        logs: [],
      },
    },
  ],
  routines: [],
  tasks: [],
  lateTasks: 0,
  deadlines: [],
  checkIns: [],
  firstUse: null,
  weekStart: 'monday',
  settings: { ...NOTIFY_DEFAULTS, morning: { enabled: false, time: '08:00' } },
  dayEndsAt: 0,
})
const off = { ...facts(), settings: { ...NOTIFY_DEFAULTS, enabled: false } }
const moment = (): ReminderMoment => ({
  now: new Date(),
  timeZone: 'Africa/Lagos',
  snoozes: [],
})

const HOUR = 60 * 60_000
let push: typeof import('./saving')
let saved: { device: string; token: string; items: PushItem[] }[]
let answer: PushAnswer
const onChange = vi.fn()
const server = {
  save: async (device: string, token: string, items: readonly PushItem[]) => {
    saved.push({ device, token, items: [...items] })
    return answer
  },
  drop: vi.fn(async (_device: string) => answer),
  tell: async () => answer,
}
const start = (user = 'me') => push.startPush({ user, server, onChange })
const restart = async (user?: string) => {
  vi.resetModules()
  push = await import('./saving')
  start(user)
}
/** The phone's reminders are planned, then the app is put away. */
const use = async (given = facts()) => {
  const part = await push.serverPart(given, moment())
  await push.saveForServer()
  return part
}
const isCovered = async (given = facts()) => (await push.serverPart(given, moment())) !== undefined

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T05:00:00Z') })
  vi.clearAllMocks()
  notes.clear()
  Object.assign(phone, {
    access: { notifications: 'on', silenced: [] },
    hasPlay: true,
    pushOnly: false,
    calls: [],
  })
  saved = []
  answer = 'done'
  await restart()
})

describe('the address', () => {
  it('is asked for once notifications are allowed, and as long as the server has a list', async () => {
    await vi.advanceTimersByTimeAsync(0)
    expect(phone.calls).toEqual(['register'])
    phone.calls.length = 0
    phone.access.notifications = 'ask'
    await restart()
    await vi.advanceTimersByTimeAsync(0)
    expect(phone.calls).toEqual([])
    phone.access.notifications = 'on'
    await push.askForAddress()
    expect(phone.calls).toEqual(['register'])
    phone.give('token')
    await use()

    phone.calls.length = 0
    phone.access.notifications = 'off'
    await restart()
    await vi.advanceTimersByTimeAsync(0)
    expect(phone.calls).toEqual(['register'])
  })
})

describe('saving', () => {
  it('needs an address, and without one the phone is on its own', async () => {
    expect(await use()).toBeUndefined()
    expect(saved).toEqual([])
    expect(phone.calls).toEqual(['register'])
  })

  it('leaves days 8 to 21 with the server, and from then on the server covers them', async () => {
    phone.give('token')
    expect(await use()).toBeUndefined()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      token: 'token',
      device: expect.stringMatching(/^[\da-f-]{36}$/),
    })
    expect(saved[0]?.items[0]).toMatchObject({ at: '2026-12-30T05:00:00.000Z', title: 'Pray' })
    expect(onChange).toHaveBeenCalledTimes(2) // for the address, and for the list

    const part = await push.serverPart(facts(), moment())
    expect(part?.until).toEqual(new Date('2026-12-29T19:00:00Z'))
    expect(part?.phone.at(-1)?.parts[0]?.type).not.toBe('paused')
  })

  it('happens at most once an hour, and only for a change', async () => {
    phone.give('token')
    await use()
    vi.advanceTimersByTime(HOUR / 2)
    await use(facts('07:00'))
    expect(saved).toHaveLength(1)
    expect(await isCovered(facts('07:00'))).toBe(false)
    vi.advanceTimersByTime(HOUR / 2)
    await use(facts('07:00'))
    expect(saved).toHaveLength(2)
    expect(await isCovered(facts('07:00'))).toBe(true)
    vi.advanceTimersByTime(2 * HOUR)
    await use(facts('07:00'))
    expect(saved).toHaveLength(2)
  })

  it('happens again after a day, and stays right until then, also after a restart', async () => {
    phone.give('token')
    await use()
    vi.advanceTimersByTime(23 * HOUR)
    await restart()
    // Firebase has not answered yet, or there is no connection.
    expect(await isCovered()).toBe(true)
    phone.give('token')
    expect(await isCovered()).toBe(true)
    vi.advanceTimersByTime(HOUR)
    await use()
    expect(saved).toHaveLength(2)
    expect(saved[1]?.device).toBe(saved[0]?.device)
  })

  it('a new address goes at once, because the old list reaches nobody', async () => {
    phone.give('token')
    await use()
    phone.give('other')
    expect(await isCovered()).toBe(false)
    await use()
    expect(saved.map(({ token }) => token)).toEqual(['token', 'other'])
  })

  it('offline waits for the next time', async () => {
    phone.give('token')
    answer = 'failed'
    await use()
    expect(await isCovered()).toBe(false)
    answer = 'done'
    await use()
    expect(saved).toHaveLength(2)
    expect(await isCovered()).toBe(true)
  })

  it('an empty list keeps the phone known: main switch off, or notifications not allowed', async () => {
    phone.give('token')
    await use(off)
    expect(saved[0]?.items).toEqual([])
    await use(off)
    expect(saved).toHaveLength(1)

    vi.advanceTimersByTime(HOUR)
    await use()
    expect(saved[1]?.items.length).toBeGreaterThan(0)
    vi.advanceTimersByTime(HOUR)
    phone.access = { notifications: 'off', silenced: [] }
    expect(await use()).toBeUndefined()
    expect(saved[2]?.items).toEqual([])
  })

  it('never sends again what was refused, but a changed list after an hour', async () => {
    phone.give('token')
    answer = 'refused'
    await use()
    vi.advanceTimersByTime(5 * HOUR)
    await restart()
    phone.give('token')
    await use()
    expect(saved).toHaveLength(1)
    answer = 'done'
    await use(facts('07:00'))
    expect(saved).toHaveLength(2)
  })

  it('waits an hour when the server has had enough', async () => {
    phone.give('token')
    answer = 'too_often'
    await use()
    await use(facts('07:00'))
    expect(saved).toHaveLength(1)
    vi.advanceTimersByTime(HOUR)
    answer = 'done'
    await use()
    expect(saved).toHaveLength(2)
  })

  it('knows nothing of what another account left on this phone', async () => {
    phone.give('token')
    await use()
    await restart('someone else')
    expect(await isCovered()).toBe(false)
  })
})

describe('on an iPhone', () => {
  /** Something changed, and the reminders were planned again. */
  const change = async (given = facts()) => {
    await push.serverPart(given, moment())
    push.saveSoon()
  }
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
  beforeEach(async () => {
    phone.pushOnly = true
    await restart()
    phone.give('token')
  })

  it('the server has everything, seconds after a change, and changes go together', async () => {
    await change()
    await wait(2000)
    await change(facts('07:00'))
    await wait(2900)
    expect(saved).toEqual([])
    await wait(100)
    expect(saved).toHaveLength(1)
    expect(saved[0]?.items[0]).toMatchObject({ at: '2026-12-23T06:00:00.000Z', title: 'Pray' })
    expect(saved[0]?.items.at(-1)).toMatchObject({ title: 'Reminders are paused' })
    await change(facts('08:00'))
    await wait(3000)
    expect(saved).toHaveLength(2)
  })

  it('nothing is sent for a reminder that has come, but once a day all of it', async () => {
    await change()
    await wait(3000)
    await wait(2 * HOUR)
    await change()
    await wait(HOUR)
    expect(saved).toHaveLength(1)
    await wait(21 * HOUR)
    await change()
    await wait(3000)
    expect(saved).toHaveLength(2)
  })

  it('a failed one is tried again, and what is put away goes at once', async () => {
    answer = 'failed'
    await change()
    await push.saveForServer()
    expect(saved).toHaveLength(1)
    answer = 'done'
    await wait(60_000)
    expect(saved).toHaveLength(2)
    await wait(HOUR)
    expect(saved).toHaveLength(2)
  })

  it('switched off, or no longer allowed, the list is empty at once, also after a restart', async () => {
    await change()
    await wait(3000)
    phone.access.notifications = 'off'
    phone.calls = []
    await restart()
    await wait(0)
    expect(phone.calls).toEqual([])
    await change()
    await wait(3000)
    expect(saved[1]).toMatchObject({ token: 'token', items: [] })
  })

  it('a test survives a change that comes before it', async () => {
    await change()
    const slots = [{ type: 'habit' as const, id: 'x', day: '2026-12-23', time: '05:02' }]
    const at = '2026-12-23T05:02:00.000Z'
    await push.sendThroughServer({ id: 5, at, title: 'Test', body: '', category: 'x', slots })
    await change(facts('07:00'))
    await wait(3000)
    expect(saved[1]?.items.at(-1)).toMatchObject({ title: 'Test' })
    await wait(2 * 60_000)
    await change(facts('08:00'))
    await wait(3000)
    expect(saved[2]?.items.at(-1)).toMatchObject({ title: 'Reminders are paused' })
  })
})

describe('what the phone may show', () => {
  it('is only told when it differs', async () => {
    const until = new Date('2026-12-29T19:00:00Z')
    await push.showServersAfter(undefined)
    await push.showServersAfter(undefined)
    await push.showServersAfter(until)
    await push.showServersAfter(until)
    expect(phone.followed.mock.calls).toEqual([
      ['me', null],
      ['me', until],
    ])
  })
})

describe('signing out', () => {
  it('first the phone forgets, then the server, then Firebase, and the next account has a new id', async () => {
    phone.give('token')
    await use()
    const [{ device } = { device: '' }] = saved
    phone.calls.length = 0
    server.drop.mockImplementation(async () => {
      phone.calls.push('drop')
      return 'done'
    })
    await push.stopHearing()
    // A pass that was still running must not bring the account back.
    await push.showServersAfter(new Date())
    expect(phone.followed).not.toHaveBeenCalled()
    await push.leavePush(server)
    expect(phone.calls).toEqual(['forget', 'drop', 'unregister'])
    expect(server.drop).toHaveBeenCalledWith(device)

    start('someone else')
    phone.give('token')
    await use()
    expect(saved[1]?.device).not.toBe(device)
  })

  it('never waits long, and does not send a list that was on its way', async () => {
    phone.give('token')
    server.drop.mockImplementation(() => new Promise(() => {}))
    await push.stopHearing()
    const left = vi.fn()
    void push.leavePush(server).then(left)
    await vi.advanceTimersByTimeAsync(3000)
    expect(left).toHaveBeenCalled()
    await push.saveForServer()
    expect(saved).toEqual([])
  })

  it('asks the server nothing on a device without push', async () => {
    server.drop.mockClear()
    await push.leavePush(server)
    expect(server.drop).not.toHaveBeenCalled()
  })
})

it('sends a test whatever the hour, without counting it as part of the list', async () => {
  const test: PushItem = {
    id: 5,
    at: '2026-12-23T05:02:00.000Z',
    title: 'Test',
    body: '',
    category: 'reminders',
    slots: [],
  }
  expect(await push.sendThroughServer(test)).toBe(false)
  phone.give('token')
  await use()
  expect(await push.sendThroughServer(test)).toBe(true)
  expect(saved[1]?.items.at(-1)).toEqual(test)
  expect(await isCovered()).toBe(true)
  await use()
  expect(saved).toHaveLength(2)
})
