import { describe, expect, it } from 'vitest'
import type { ReminderFacts, ReminderTask } from './facts'
import { isReminderNeeded } from './plan'
import type { ReminderSlot } from './slots'
import { at, EARLY, facts, lines, NIGHT, only, plan, TODAY, task } from './testing'

const TASKS = only(['tasks'])
const of = (tasks: ReminderTask[], change: Partial<ReminderFacts> = {}, moment = {}) =>
  plan({ tasks, settings: TASKS, ...change }, moment)
const slot: ReminderSlot = { type: 'task', id: 'Call', day: TODAY, time: '15:00' }

describe('a task with a time', () => {
  it('reminds once, at its time or before it', () => {
    const tasks = [
      task('Call', TODAY, '15:00'),
      task('Pack', '2026-12-25', '09:00', { remind: '1d' }),
      task('Bus', TODAY, '12:00', { remind: '10m' }),
      task('Off', TODAY, '12:00', { remind: 'off' }),
      task('No time', TODAY),
    ]
    const planned = of(tasks)
    expect(lines(planned)).toEqual([
      '12-23T10:50 task Bus',
      '12-23T14:00 task Call',
      '12-24T08:00 task Pack 2026-12-25',
    ])
    expect(planned[2]).toMatchObject({
      kind: 'first',
      on: '2026-12-24',
      date: '2026-12-24',
      time: '09:00',
      parts: [{ id: 'Pack', due: { day: '2026-12-25', time: '09:00' } }],
    })
  })

  it('reminds at a chosen moment, also without a date', () => {
    const chosen = { remind: 'chosen', reminderAt: '2026-12-24T10:30:00.000Z' } as const
    const planned = of([
      task('Think', null, null, chosen),
      task('Send', '2027-02-01', null, chosen),
    ])
    expect(planned.map((each) => [each.at.toISOString(), each.parts[0]?.due])).toEqual([
      ['2026-12-24T10:30:00.000Z', null],
      ['2026-12-24T10:30:00.000Z', { day: '2027-02-01', time: null }],
    ])
  })

  it('stays apart from others at the same minute, as each has its own Done', () => {
    expect(lines(of([task('A', TODAY, '15:00'), task('B', TODAY, '15:00')]))).toEqual([
      '12-23T14:00 task A',
      '12-23T14:00 task B',
    ])
  })

  it('is silent once the time has passed, or with its switch off', () => {
    const tasks = [task('Call', TODAY, '15:00')]
    expect(of(tasks, {}, { now: at('2026-12-23T14:00:00Z') })).toEqual([])
    expect(of(tasks, { settings: only(['habits']) })).toEqual([])
    expect(of(tasks, { settings: only(['tasks'], { enabled: false }) })).toEqual([])
  })

  it('follows the user to another time zone', () => {
    const [first] = of([task('Call', TODAY, '15:00')], {}, { timeZone: 'America/New_York' })
    expect(first?.at).toEqual(at('2026-12-23T20:00:00Z'))
  })
})

describe('snoozing a task', () => {
  const snoozed = {
    now: at('2026-12-23T14:01:00Z'),
    snoozes: [{ slots: [slot], until: at('2026-12-23T14:11:00Z') }],
  }

  it('comes again, unless the task is done or was moved', () => {
    const [first] = of([task('Call', TODAY, '15:00')], {}, snoozed)
    expect(first).toMatchObject({ kind: 'snooze', at: at('2026-12-23T14:11:00Z') })
    expect(of([], {}, snoozed)).toEqual([])
    expect(lines(of([task('Call', TODAY, '18:00')], {}, snoozed))).toEqual([
      '12-23T17:00 task Call',
    ])
  })

  it('does not swallow an earlier or later reminder that was asked for since', () => {
    // It reminded an hour before, was snoozed, and is now to remind at its time as well.
    const early = {
      now: at('2026-12-23T13:01:00Z'),
      snoozes: [{ slots: [slot], until: at('2026-12-23T13:11:00Z') }],
    }
    expect(lines(of([task('Call', TODAY, '15:00')], {}, early))).toEqual([
      '12-23T13:11 task Call',
      '12-23T14:00 task Call',
    ])
  })
})

describe('is one on the screen still needed?', () => {
  const needed = (tasks: ReminderTask[], now = '2026-12-23T16:00:00Z') =>
    isReminderNeeded(facts({ tasks }), { ...EARLY, now: at(now) }, [slot])
  it('until the task is done, moved or no longer reminds', () => {
    expect(needed([task('Call', TODAY, '15:00')])).toBe(true)
    expect(needed([task('Call', TODAY, '15:00')], '2026-12-24T16:00:00Z')).toBe(true)
    expect(needed([])).toBe(false)
    expect(needed([task('Call', '2026-12-24', '15:00')])).toBe(false)
    expect(needed([task('Call', TODAY, '15:00', { remind: 'off' })])).toBe(false)
  })
})

it('in the quiet hours it waits for their end, with its own buttons when it is alone', () => {
  const settings = only(['tasks'], { quiet: NIGHT })
  const [first, ...rest] = of([task('Fly', '2026-12-24', '05:00')], { settings })
  expect(rest).toEqual([])
  expect(first).toMatchObject({
    kind: 'held',
    at: at('2026-12-24T06:00:00Z'),
    parts: [{ type: 'task', id: 'Fly', due: { day: '2026-12-24', time: '05:00' } }],
  })
})
