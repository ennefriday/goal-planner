import { describe, expect, it } from 'vitest'
import { inQuietHours, type RemindingTask, taskReminderAt } from './notify'

describe('quiet hours', () => {
  it('go past midnight, and end on the minute', () => {
    const night = { from: '22:00', to: '07:00' }
    const quiet = ['21:59', '22:00', '23:59', '00:00', '06:59', '07:00', '12:00'].filter((time) =>
      inQuietHours(night, time),
    )
    expect(quiet).toEqual(['22:00', '23:59', '00:00', '06:59'])
  })
  it('can lie within a day', () => {
    const lunch = { from: '12:00', to: '13:30' }
    expect(['11:59', '12:00', '13:29', '13:30'].map((time) => inQuietHours(lunch, time))).toEqual([
      false,
      true,
      true,
      false,
    ])
  })
  it('are nothing while off, or when they end as they begin', () => {
    expect(inQuietHours(null, '03:00')).toBe(false)
    expect(inQuietHours({ from: '08:00', to: '08:00' }, '08:00')).toBe(false)
  })
})

describe('when a task reminds', () => {
  const task: RemindingTask = {
    dueDate: '2026-12-24',
    dueTime: '09:00',
    remind: null,
    reminderAt: null,
  }
  const at = (change: Partial<RemindingTask>, zone = 'Africa/Lagos') =>
    taskReminderAt({ ...task, ...change }, zone)?.toISOString() ?? null

  it('is at its time, unless asked for earlier', () => {
    expect(at({})).toBe('2026-12-24T08:00:00.000Z')
    expect(at({ remind: '10m' })).toBe('2026-12-24T07:50:00.000Z')
    expect(at({ remind: '1h' })).toBe('2026-12-24T07:00:00.000Z')
    expect(at({ remind: '1d' })).toBe('2026-12-23T08:00:00.000Z')
    expect(at({ remind: 'off' })).toBeNull()
  })
  it('can be any moment, also without a date', () => {
    const chosen = { remind: 'chosen', reminderAt: '2026-12-20T18:00:00.000Z' } as const
    expect(at(chosen)).toBe('2026-12-20T18:00:00.000Z')
    expect(at({ ...chosen, dueDate: null, dueTime: null })).toBe('2026-12-20T18:00:00.000Z')
    // Two devices can leave it like this.
    expect(at({ remind: 'chosen' })).toBeNull()
    // Only a chosen one counts.
    expect(at({ reminderAt: '2026-12-20T18:00:00.000Z' })).toBe('2026-12-24T08:00:00.000Z')
  })
  it('is never without a time', () => {
    expect(at({ dueTime: null, remind: '1h' })).toBeNull()
    expect(at({ dueDate: null, dueTime: null })).toBeNull()
  })
  it('keeps the time of day when the clocks change', () => {
    // In Berlin the clocks went forward in the night to 28 March 2027.
    const change = { dueDate: '2027-03-28', remind: '1d' } as const
    expect(at({ ...change, remind: null }, 'Europe/Berlin')).toBe('2027-03-28T07:00:00.000Z')
    expect(at(change, 'Europe/Berlin')).toBe('2027-03-27T08:00:00.000Z')
  })
})
