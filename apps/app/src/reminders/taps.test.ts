import type { ReminderSlot } from '@goalwren/domain'
import type { ReminderAction } from '@goalwren/platform/reminders'
import { beforeEach, expect, it, vi } from 'vitest'

const notes = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => notes.get(key) ?? null,
  setItem: (key: string, value: string) => notes.set(key, value),
})
const slot: ReminderSlot = { type: 'habit', id: 'h1', day: '2026-12-23', time: '06:00' }
const tap = (action: ReminderAction['action'], change: Partial<ReminderAction> = {}) => ({
  action,
  id: 7,
  title: 'Pray',
  body: '',
  at: new Date('2026-12-23T05:00:00Z'),
  slots: [slot],
  ...change,
})

let taps: typeof import('./taps')
/** The app is closed and opened again. */
const restart = async () => {
  vi.resetModules()
  taps = await import('./taps')
}
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T05:01:00Z') })
  notes.clear()
  await restart()
})

it('keeps a tap until someone can handle it, also over a restart', async () => {
  taps.recordTap(tap('done'))
  await restart()
  const handle = vi.fn(async () => {})
  await taps.handleTaps(handle)
  expect(handle.mock.calls).toEqual([
    [
      {
        action: 'done',
        slots: [slot],
        at: '2026-12-23T05:00:00.000Z',
        tapped: '2026-12-23T05:01:00.000Z',
      },
    ],
  ])
  await taps.handleTaps(handle)
  expect(handle).toHaveBeenCalledOnce()
})

it('ignores the same tap when Android hands it over again, also days later', async () => {
  const handle = vi.fn(async () => {})
  taps.recordTap(tap('done'))
  taps.recordTap(tap('done'))
  await taps.handleTaps(handle)
  await restart()
  taps.recordTap(tap('done'))
  await taps.handleTaps(handle)
  expect(handle).toHaveBeenCalledOnce()
  // A later reminder for the same habit is another tap.
  taps.recordTap(tap('done', { id: 8 }))
  await taps.handleTaps(handle)
  expect(handle).toHaveBeenCalledTimes(2)
})

it('never handles one twice when asked twice at once', async () => {
  taps.recordTap(tap('done'))
  const handle = vi.fn(async () => {})
  await Promise.all([taps.handleTaps(handle), taps.handleTaps(handle)])
  expect(handle).toHaveBeenCalledOnce()
})

it('keeps the tap when handling it fails, and tries again', async () => {
  taps.recordTap(tap('done'))
  await expect(taps.handleTaps(() => Promise.reject(new Error('no')))).rejects.toThrow('no')
  const handle = vi.fn(async () => {})
  await taps.handleTaps(handle)
  expect(handle).toHaveBeenCalledOnce()
})

it('a tap that fails holds up no other, and is given up after three tries', async () => {
  vi.setSystemTime(new Date('2026-12-23T05:01:00Z'))
  taps.recordTap(tap('done', { slots: [{ ...slot, id: 'bad' }] }))
  taps.recordTap(tap('done', { id: 8, slots: [{ ...slot, id: 'good' }] }))
  const handled: (string | undefined)[] = []
  const handle = async ({ slots }: { slots: readonly ReminderSlot[] }) => {
    handled.push(slots[0]?.id)
    if (slots[0]?.id === 'bad') throw new Error('no')
  }
  await expect(taps.handleTaps(handle)).rejects.toThrow('no')
  expect(handled.splice(0)).toEqual(['bad', 'good'])
  // The tries are counted over a restart too.
  await restart()
  await expect(taps.handleTaps(handle)).rejects.toThrow('no')
  await restart()
  await expect(taps.handleTaps(handle)).rejects.toThrow('no')
  expect(handled.splice(0)).toEqual(['bad', 'bad'])
  await restart()
  await taps.handleTaps(handle)
  expect(handled).toEqual([])
})

it('a tap about nothing real that an older version kept is gone after the update', async () => {
  const bad = { ...slot, day: 'garbage' }
  const kept = {
    waiting: [{ action: 'done', slots: [bad] }],
    snoozes: [{ slots: [bad], until: 'x' }],
  }
  notes.set('goalwren.reminder-taps', JSON.stringify(kept))
  await restart()
  expect(taps.useTaps.getState()).toMatchObject({ waiting: [], snoozes: [] })
})

it('a failure alone starts no new try by itself', async () => {
  taps.recordTap(tap('done'))
  const { waiting } = taps.useTaps.getState()
  await expect(taps.handleTaps(() => Promise.reject(new Error('no')))).rejects.toThrow('no')
  expect(taps.useTaps.getState().waiting).toBe(waiting)
})

it('snoozes for ten minutes from the tap, once per tap, and a new snooze replaces the old', async () => {
  taps.recordTap(tap('snooze'))
  vi.setSystemTime(new Date('2026-12-23T05:05:00Z'))
  taps.recordTap(tap('snooze'))
  expect(taps.currentSnoozes()).toEqual([
    { slots: [slot], until: new Date('2026-12-23T05:11:00Z') },
  ])
  await restart()
  taps.recordTap(tap('snooze', { id: 9, at: new Date('2026-12-23T05:11:00Z') }))
  expect(taps.currentSnoozes()).toEqual([
    { slots: [slot], until: new Date('2026-12-23T05:15:00Z') },
  ])
})

it('forgets snoozes of days that can no longer be ticked', () => {
  taps.recordTap(tap('snooze'))
  vi.setSystemTime(new Date('2026-12-28T05:00:00Z'))
  taps.recordTap(tap('snooze', { id: 9, slots: [{ ...slot, day: '2026-12-28' }] }))
  expect(taps.currentSnoozes()).toHaveLength(1)
})

it('snoozes everything a notification stood for as one, and moves what was snoozed before', () => {
  const evening: ReminderSlot = { type: 'evening', day: '2026-12-23', time: '20:00' }
  const general: ReminderSlot = { ...evening, type: 'general' }
  taps.recordTap(tap('snooze', { slots: [slot] }))
  taps.recordTap(tap('snooze', { id: 8, slots: [general, evening] }))
  expect(taps.currentSnoozes().map(({ slots }) => slots)).toEqual([[slot], [general, evening]])
  vi.setSystemTime(new Date('2026-12-23T05:03:00Z'))
  taps.recordTap(tap('snooze', { id: 9, slots: [general] }))
  expect(taps.currentSnoozes().map(({ slots }) => slots)).toEqual([[slot], [evening], [general]])
})

it('understands what an older version of the app kept', async () => {
  const time = { day: '2026-12-23', time: '06:00' }
  const old = {
    waiting: [{ action: 'done', slot: { habitId: 'h1', ...time } }],
    seen: ['7 2026-12-23T05:00:00.000Z'],
    snoozes: [{ habitId: null, routineId: 'r1', ...time, until: '2026-12-23T05:11:00.000Z' }],
  }
  notes.set('goalwren.reminder-taps', JSON.stringify(old))
  await restart()
  expect(taps.currentSnoozes()).toEqual([
    { slots: [{ type: 'routine', id: 'r1', ...time }], until: new Date('2026-12-23T05:11:00Z') },
  ])
  const handle = vi.fn(async () => {})
  await taps.handleTaps(handle)
  expect(handle).toHaveBeenCalledWith(expect.objectContaining({ action: 'done', slots: [slot] }))
})

it('leaves nothing behind after signing out', async () => {
  taps.recordTap(tap('done'))
  taps.recordTap(tap('snooze', { id: 8 }))
  taps.forgetTaps()
  await restart()
  expect(taps.useTaps.getState()).toEqual({ waiting: [], seen: [], snoozes: [] })
})
