import { NOTIFY_DEFAULTS, type ReminderFacts, type ReminderMoment } from '@goalwren/domain'
import { expect, it, vi } from 'vitest'
import { planForServer } from './server-plan'

vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {} }))

const moment: ReminderMoment = {
  now: new Date('2026-12-23T04:30:00Z'),
  timeZone: 'Africa/Lagos',
  snoozes: [],
}
const facts = (count: number, name = 'Pray'): ReminderFacts => ({
  habits: Array.from({ length: count }, (_, n) => ({
    id: `0000000${n}-0000-4000-8000-000000000000`,
    name,
    times: [{ time: '06:00', followUps: 0 }],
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
  settings: { ...NOTIFY_DEFAULTS, morning: { enabled: false, time: '08:00' } },
  dayEndsAt: 0,
})

it('gives the server the same words, channel and buttons as the phone', () => {
  const { items } = planForServer(facts(1), moment, [])
  expect(items[0]).toEqual({
    id: expect.any(Number),
    at: '2026-12-30T05:00:00.000Z',
    title: 'Pray',
    body: 'It’s time.',
    category: 'reminders',
    buttons: 'reminder',
    slots: [
      {
        type: 'habit',
        id: '00000000-0000-4000-8000-000000000000',
        day: '2026-12-30',
        time: '06:00',
      },
    ],
  })
  expect(items.at(-1)).toMatchObject({ title: 'Reminders are paused', category: 'reminders' })
  expect(items.at(-1)).not.toHaveProperty('buttons')
  const muted = planForServer(facts(1), moment, ['habits']).items.at(-1)
  expect(muted?.category).toBe('tasks')
})

it('cuts the far end when the texts are too long, and says so there', () => {
  const long = facts(9, 'é'.repeat(180))
  const full = planForServer(long, moment, [])
  const { items } = planForServer(long, moment, [], { mostBytes: 40_000 })
  expect(items.length).toBeLessThan(full.items.length)
  expect(new TextEncoder().encode(JSON.stringify(items)).length).toBeLessThanOrEqual(40_000)
  expect(items.at(-1)?.title).toBe('Reminders are paused')
  expect(items.slice(0, -2)).toEqual(full.items.slice(0, items.length - 2))
})

it('never sends more than the server takes, with room for the test', () => {
  const { items } = planForServer(facts(20), moment, [])
  expect(items).toHaveLength(199)
  expect(items.at(-1)?.title).toBe('Reminders are paused')
})
