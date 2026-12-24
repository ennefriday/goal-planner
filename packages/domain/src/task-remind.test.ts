import { describe, expect, it } from 'vitest'
import { NOTIFY_DEFAULTS, QUIET_DEFAULT, type RemindingTask } from './notify'
import { chosenProblem, firstChosen, remindChoices, remindFor, remindPlan } from './task-remind'

const ZONE = 'Africa/Lagos'
/** 10:00 in Lagos, on a Thursday. */
const NOW = new Date('2026-12-24T09:00:00Z')
const task: RemindingTask = {
  dueDate: '2026-12-26',
  dueTime: '09:00',
  remind: null,
  reminderAt: null,
}
/** 18:00 on the evening before the task. */
const EVENING = '2026-12-25T17:00:00.000Z'
const chosen = { ...task, remind: 'chosen', reminderAt: EVENING } as const

describe('a changed date or time', () => {
  const next = (before: RemindingTask, change: Partial<RemindingTask>, now = NOW) =>
    remindFor(before, change, now, ZONE)

  it('changes nothing about the usual reminder, or one that is off', () => {
    expect(next(task, { dueDate: '2026-12-30' })).toEqual({})
    expect(next({ ...task, remind: 'off' }, { dueDate: null, dueTime: null })).toEqual({})
  })
  it('drops "1 hour before" when the time or the date goes', () => {
    const before = { ...task, remind: '1h' } as const
    expect(next(before, { dueTime: null })).toEqual({ remind: null })
    expect(next(before, { dueDate: null, dueTime: null })).toEqual({ remind: null })
    expect(next({ ...task, dueTime: null }, { remind: '1h' })).toEqual({ remind: null })
    expect(next(before, { dueTime: '15:00' })).toEqual({})
    // One that was left without a time by another device isn't touched by a change to its name.
    expect(next(before, {})).toEqual({})
  })
  it('moves a chosen moment with the task, at the same clock time', () => {
    expect(next(chosen, { dueDate: '2027-01-02' })).toEqual({
      reminderAt: '2027-01-01T17:00:00.000Z',
    })
    // In Berlin the clocks went forward in the night to 28 March 2027.
    const berlin = { ...chosen, dueDate: '2027-03-27', reminderAt: '2027-03-26T17:00:00.000Z' }
    expect(remindFor(berlin, { dueDate: '2027-03-30' }, NOW, 'Europe/Berlin')).toEqual({
      reminderAt: '2027-03-29T16:00:00.000Z',
    })
  })
  it('leaves a chosen moment alone when only the time changes, or the date comes or goes', () => {
    expect(next(chosen, { dueTime: '15:00' })).toEqual({})
    expect(next(chosen, { dueTime: null })).toEqual({})
    expect(next(chosen, { dueDate: null, dueTime: null })).toEqual({})
    expect(next({ ...chosen, dueDate: null, dueTime: null }, { dueDate: '2026-12-30' })).toEqual({})
  })
  it('goes back to the usual one when only the reminder would be in the past', () => {
    const today = { dueDate: '2026-12-24', dueTime: '15:00' }
    expect(next({ ...task, remind: '1d' }, today)).toEqual({ remind: null })
    expect(next(chosen, { dueDate: '2026-12-24', dueTime: '20:00' })).toEqual({ remind: null })
    expect(next({ ...chosen, dueTime: null }, { dueDate: '2026-12-24' })).toEqual({ remind: null })
  })
  it('survives a date typed key by key, which is in the past for a moment', () => {
    const half = { ...chosen, dueDate: '2026-12-02', ...next(chosen, { dueDate: '2026-12-02' }) }
    expect(half).toMatchObject({ remind: 'chosen', reminderAt: '2026-12-01T17:00:00.000Z' })
    expect(next(half, { dueDate: '2026-12-26' })).toEqual({ reminderAt: EVENING })
    const early = { ...task, dueDate: '2026-12-24', dueTime: '15:00', remind: '1h' } as const
    expect(next(early, { dueTime: '01:00' })).toEqual({})
  })
  it('keeps what is chosen in the same change', () => {
    const undo = { dueDate: '2026-12-20', remind: 'chosen', reminderAt: EVENING } as const
    expect(next(task, undo)).toEqual({})
    expect(next(chosen, { dueDate: '2026-12-30', reminderAt: EVENING })).toEqual({})
  })
})

describe('a chosen moment', () => {
  it('is refused once it has passed', () => {
    const at = (reminderAt: string) => chosenProblem({ remind: 'chosen', reminderAt }, NOW)
    expect(at('2026-12-24T09:00:00Z')).toContain('has passed')
    expect(at('2026-12-24T09:01:00Z')).toBeUndefined()
    const other = { remind: null, reminderAt: '2020-01-01T09:00:00Z' }
    expect(chosenProblem(other, NOW)).toBeUndefined()
  })
  it('begins with the last one, the usual one, or the next full hour', () => {
    const first = (change: Partial<RemindingTask>) => firstChosen({ ...task, ...change }, NOW, ZONE)
    expect(first({ reminderAt: EVENING })).toBe(EVENING)
    expect(first({ reminderAt: '2026-12-01T09:00:00Z' })).toBe('2026-12-26T08:00:00.000Z')
    expect(first({ dueTime: null })).toBe('2026-12-26T08:00:00.000Z')
    expect(first({ dueDate: '2026-12-24', dueTime: null })).toBe('2026-12-24T10:00:00.000Z')
    expect(first({ dueDate: null, dueTime: null })).toBe('2026-12-24T10:00:00.000Z')
  })
})

describe('the choices', () => {
  const choices = (change: Partial<RemindingTask>) => {
    const { value, options } = remindChoices({ ...task, ...change }, NOW, ZONE)
    return [value, ...options.map((option) => option.value)]
  }
  it('depend on the date and time', () => {
    expect(choices({})).toEqual(['', '', '10m', '1h', '1d', 'chosen', 'off'])
    expect(choices({ dueTime: null })).toEqual(['', '', 'chosen', 'off'])
    expect(choices({ dueDate: null, dueTime: null })).toEqual(['', 'chosen', ''])
    expect(choices({ dueDate: null, dueTime: null, remind: 'off' })).toEqual(['', 'chosen', ''])
    // Two devices can leave it like this.
    expect(choices({ dueTime: null, remind: '1h' })).toEqual(['', '', 'chosen', 'off'])
  })
  it('leave out what has passed, unless it is the one it has', () => {
    const soon = { dueDate: '2026-12-24', dueTime: '10:30' }
    expect(choices(soon)).toEqual(['', '', '10m', 'chosen', 'off'])
    expect(choices({ ...soon, remind: '1h' })).toEqual(['1h', '', '10m', '1h', 'chosen', 'off'])
  })
})

describe('when it really comes', () => {
  const settings = { ...NOTIFY_DEFAULTS, quiet: QUIET_DEFAULT }
  const plan = (change: Partial<RemindingTask>, given = settings) =>
    remindPlan({ ...task, ...change }, given, NOW, ZONE)

  it('is at its own time, or with the morning ones', () => {
    const at = { kind: 'comes', day: '2026-12-26', held: false }
    expect(plan({ remind: '10m' })).toEqual({ ...at, time: '08:50' })
    expect(plan({ dueTime: null })).toEqual({ ...at, time: '08:00' })
    // Two devices can leave it like this. It is named in the morning all the same.
    expect(plan({ dueTime: null, remind: '1h' })).toEqual({ ...at, time: '08:00' })
    expect(plan({ dueDate: null, dueTime: null })).toEqual({ kind: 'none' })
    expect(plan({ remind: 'off' })).toEqual({ kind: 'none' })
    expect(plan({ remind: 'chosen' })).toEqual({ kind: 'none' })
  })
  it('waits for the end of the quiet hours', () => {
    const comes = { kind: 'comes', time: '07:00', held: true }
    expect(plan({ dueTime: '06:00' })).toEqual({ ...comes, day: '2026-12-26' })
    expect(plan({ dueTime: '23:00' })).toEqual({ ...comes, day: '2026-12-27' })
    const lunch = { ...settings, quiet: { from: '12:00', to: '13:00' } }
    const at = { kind: 'comes', day: '2026-12-26', time: '13:00', held: true }
    expect(plan({ dueTime: '12:30' }, lunch)).toEqual(at)
    expect(plan({ dueTime: '13:00' }, lunch)).toEqual({ ...at, held: false })
  })
  it('says what has passed. Late ones are counted each morning', () => {
    expect(plan({ dueDate: '2026-12-24' })).toEqual({ kind: 'passed' })
    expect(plan({ dueDate: '2026-12-24', dueTime: null })).toEqual({ kind: 'every-morning' })
  })
  it('says what the user switched off, only if that is what is missing', () => {
    const off = { enabled: false }
    expect(plan({}, { ...settings, enabled: false })).toEqual({ kind: 'switched-off', by: 'all' })
    expect(plan({}, { ...settings, tasks: off })).toEqual({ kind: 'switched-off', by: 'tasks' })
    const quiet = { ...settings, morning: { ...settings.morning, enabled: false } }
    expect(plan({ dueTime: null }, quiet)).toEqual({ kind: 'switched-off', by: 'morning' })
    expect(plan({}, quiet).kind).toBe('comes')
    expect(plan({ remind: 'off' }, { ...settings, enabled: false })).toEqual({ kind: 'none' })
  })
})
