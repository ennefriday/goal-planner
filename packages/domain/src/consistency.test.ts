import { describe, expect, it } from 'vitest'
import { consistencyOf } from './consistency'
import { addDays, type Day } from './day'
import type { HabitHistory, Pause, Schedule } from './schedule'

const today = '2026-12-23' // a Wednesday

const habit = (
  startsOn: Day,
  schedule: Schedule,
  doneDays: Day[],
  pauses: Pause[] = [],
): HabitHistory => ({
  firstDay: startsOn,
  versions: [{ ...schedule, startsOn, weekStart: 'monday' }],
  pauses,
  logs: doneDays.map((day) => ({ day, done: true })),
})

/** The given number of days, ending yesterday. */
const lastDays = (count: number) => Array.from({ length: count }, (_, i) => addDays(today, -1 - i))

describe('consistency by days', () => {
  const daily: Schedule = { type: 'daily' }

  it('is the share of scheduled days done over the last 7, 30 or 90', () => {
    const h = habit('2026-01-01', daily, lastDays(6))
    expect(consistencyOf(h, 7, today)).toBe(86)
    expect(consistencyOf(h, 30, today)).toBe(20)
    expect(consistencyOf(h, 90, today)).toBe(7)
  })

  it('leaves today out until it ends', () => {
    expect(consistencyOf(habit('2026-01-01', daily, lastDays(7)), 7, today)).toBe(100)
    expect(consistencyOf(habit('2026-01-01', daily, [today]), 7, today)).toBe(0)
  })

  it('counts from the first day of a newer habit', () => {
    expect(consistencyOf(habit('2026-12-19', daily, lastDays(3)), 30, today)).toBe(75)
  })

  it('has no value when nothing was scheduled', () => {
    expect(consistencyOf(habit(today, daily, [today]), 7, today)).toBeNull()
    expect(consistencyOf(habit('2027-01-01', daily, []), 30, today)).toBeNull()
    const paused = [{ startsOn: '2026-12-01', endsOn: null }]
    expect(consistencyOf(habit('2026-01-01', daily, [], paused), 7, today)).toBeNull()
    expect(
      consistencyOf({ firstDay: today, versions: [], pauses: [], logs: [] }, 7, today),
    ).toBeNull()
  })

  it('leaves out unscheduled and paused days, ticked or not', () => {
    const weekdays: Schedule = { type: 'weekdays', weekdays: [1, 2] }
    // Scheduled in the last 7 days: Monday 21 and Tuesday 22
    expect(consistencyOf(habit('2026-01-01', weekdays, lastDays(1)), 7, today)).toBe(50)
    expect(consistencyOf(habit('2026-01-01', weekdays, ['2026-12-18']), 7, today)).toBe(0)
    const pauses = [{ startsOn: '2026-12-21', endsOn: '2026-12-21' }]
    expect(consistencyOf(habit('2026-01-01', weekdays, lastDays(1), pauses), 7, today)).toBe(100)
  })
})

describe('consistency by weeks and months', () => {
  const threeAWeek: Schedule = { type: 'weekly', timesPerPeriod: 3 }

  it('uses whole weeks that ended in the window, and never the open one', () => {
    // Week of 14 December: two of three. This week: three of three, still open.
    const doneDays = ['2026-12-14', '2026-12-15', '2026-12-21', '2026-12-22', today]
    expect(consistencyOf(habit('2026-11-30', threeAWeek, doneDays), 7, today)).toBe(67)
    // Weeks of 30 November and 7 December add nothing done.
    expect(consistencyOf(habit('2026-11-30', threeAWeek, doneDays), 30, today)).toBe(22)
  })

  it('does not let extra ticks in one week make up for another', () => {
    const doneDays = [0, 1, 2, 3, 4, 5].map((n) => addDays('2026-12-14', n))
    expect(consistencyOf(habit('2026-12-07', threeAWeek, doneDays), 30, today)).toBe(50)
  })

  it('asks a week for no more times than it had days for', () => {
    // Began on Saturday, so two days were left.
    expect(consistencyOf(habit('2026-12-19', threeAWeek, ['2026-12-19']), 7, today)).toBe(50)
  })

  it('has no value until a week or month has ended', () => {
    expect(consistencyOf(habit('2026-12-21', threeAWeek, ['2026-12-21']), 30, today)).toBeNull()
  })

  it('takes one time off the target for each paused day that was missed', () => {
    const week = (doneDays: Day[], pausedFrom: Day) => {
      const pauses = [{ startsOn: pausedFrom, endsOn: '2026-12-20' }]
      return consistencyOf(habit('2026-12-14', threeAWeek, doneDays, pauses), 7, today)
    }
    expect(week([], '2026-12-20')).toBe(0)
    expect(week(['2026-12-14'], '2026-12-20')).toBe(50)
    expect(week(['2026-12-14', '2026-12-15'], '2026-12-20')).toBe(100)
    expect(week(['2026-12-14'], '2026-12-17')).toBe(100)
    // Three paused days cover all three times, so there is nothing to measure.
    expect(week([], '2026-12-18')).toBeNull()
  })

  it('counts an ended habit up to its last day', () => {
    const h = habit('2026-12-14', threeAWeek, ['2026-12-14', '2026-12-17'])
    expect(consistencyOf({ ...h, endedOn: '2026-12-16' }, 7, today)).toBe(33)
    expect(consistencyOf({ ...h, endedOn: '2026-12-16' }, 7, '2027-02-01')).toBeNull()
  })

  const twiceAMonth: Schedule = { type: 'monthly', timesPerPeriod: 2 }

  it('uses months that ended in the window, and never over 7 days', () => {
    const doneDays = ['2026-10-05', '2026-11-05', '2026-11-06', '2026-12-05']
    const h = habit('2026-10-01', twiceAMonth, doneDays)
    expect(consistencyOf(h, 30, today)).toBe(100)
    expect(consistencyOf(h, 90, today)).toBe(75)
    expect(consistencyOf(h, 7, today)).toBeNull()
    expect(consistencyOf(h, 7, '2026-12-01')).toBeNull()
  })

  it('falls back to the last finished month over 30 days', () => {
    const h = habit('2026-11-01', twiceAMonth, ['2026-11-05', '2026-11-06', '2026-12-05'])
    // No month ended from 1 to 30 January.
    expect(consistencyOf(h, 30, '2027-01-31')).toBe(50)
    expect(consistencyOf(h, 30, '2026-11-30')).toBeNull()
  })

  it('has no fallback once the habit is no longer monthly', () => {
    const pauses = [{ startsOn: '2026-12-01', endsOn: null }]
    const h = habit('2026-11-01', twiceAMonth, ['2026-11-05'], pauses)
    h.versions = [...h.versions, { type: 'daily', startsOn: '2026-12-01', weekStart: 'monday' }]
    expect(consistencyOf(h, 30, '2027-01-31')).toBeNull()
  })

  it('does not take days from before the habit became monthly for a finished month', () => {
    const h = habit('2026-12-01', { type: 'daily' }, ['2026-12-01'])
    h.versions = [...h.versions, { ...twiceAMonth, startsOn: '2027-01-01', weekStart: 'monday' }]
    expect(consistencyOf(h, 30, '2027-01-31')).toBeNull()
  })
})
