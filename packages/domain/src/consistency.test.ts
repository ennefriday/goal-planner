import { describe, expect, it } from 'vitest'
import { consistencyIn, consistencyOf, isUsedIn, keptIn } from './consistency'
import { addDays, type Day } from './day'
import type { HabitHistory, Pause, Schedule } from './schedule'
import { type SpanUnit, spanOf } from './span'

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

describe('inside a calendar week, month or year', () => {
  const daily: Schedule = { type: 'daily' }
  const kept = (h: HabitHistory, day: Day, unit: SpanUnit, on = today) => {
    const { done, asked } = keptIn(h, spanOf(day, unit, 'monday'), on)
    return `${done} of ${asked}`
  }
  const days = (start: Day, count: number) =>
    Array.from({ length: count }, (_, i) => addDays(start, i))

  it('counts planned days that have ended, and leaves today out until then', () => {
    const h = habit('2026-01-01', daily, ['2026-12-20', '2026-12-21', today])
    expect(kept(h, today, 'week')).toBe('1 of 2')
    expect(kept(h, '2026-12-14', 'week')).toBe('1 of 7')
    expect(kept(h, today, 'month')).toBe('2 of 22')
    expect(kept(h, today, 'year')).toBe('2 of 356')
  })

  it('counts a leap year whole, and a first week from its first day', () => {
    const h = habit('2027-12-30', daily, days('2028-02-01', 29))
    expect(kept(h, '2028-06-01', 'year', '2029-01-01')).toBe('29 of 366')
    expect(kept(h, '2028-02-10', 'month', '2029-01-01')).toBe('29 of 29')
    expect(kept(h, '2027-12-30', 'week', '2029-01-01')).toBe('0 of 4')
  })

  it('leaves out paused days and days after the end', () => {
    const pauses = [{ startsOn: '2026-12-15', endsOn: '2026-12-17' }]
    const h = habit('2026-01-01', daily, ['2026-12-14', '2026-12-18'], pauses)
    expect(kept(h, '2026-12-14', 'week')).toBe('2 of 4')
    expect(kept({ ...h, endedOn: '2026-12-19' }, '2026-12-14', 'week')).toBe('2 of 3')
    expect(kept({ ...h, endedOn: '2026-12-19' }, today, 'week')).toBe('0 of 0')
  })

  it('judges each day by the schedule it had', () => {
    const h: HabitHistory = {
      ...habit('2026-01-01', daily, days('2026-12-07', 14)),
      versions: [
        { ...daily, startsOn: '2026-01-01', weekStart: 'monday' },
        { type: 'weekdays', weekdays: [1, 3], startsOn: '2026-12-16', weekStart: 'monday' },
      ],
    }
    // Monday and Tuesday were daily, and after that only Wednesday was asked for.
    expect(kept(h, '2026-12-14', 'week')).toBe('3 of 3')
    expect(kept(h, '2026-12-07', 'week')).toBe('7 of 7')
  })

  it('counts a weekly habit in the month its week ends in, and never twice', () => {
    const h = habit('2026-11-02', { type: 'weekly', timesPerPeriod: 3 }, [
      // The week from 30 November to 6 December, with one more than it asked for.
      ...days('2026-11-30', 4),
      '2026-12-22',
    ])
    expect(kept(h, '2026-11-15', 'month')).toBe('0 of 12')
    expect(kept(h, '2026-12-15', 'month')).toBe('3 of 9')
    expect(kept(h, '2026-12-01', 'week')).toBe('3 of 3')
    // This week is still open.
    expect(kept(h, today, 'week')).toBe('0 of 0')
    expect(kept(h, today, 'year')).toBe('3 of 21')
  })

  it('counts a week that starts on Sunday by its own days', () => {
    const h: HabitHistory = {
      ...habit('2026-11-29', { type: 'weekly', timesPerPeriod: 2 }, ['2026-12-06', '2026-12-12']),
      versions: [
        { type: 'weekly', timesPerPeriod: 2, startsOn: '2026-11-29', weekStart: 'sunday' },
      ],
    }
    expect(keptIn(h, spanOf('2026-12-06', 'week', 'sunday'), today)).toEqual({ done: 2, asked: 2 })
    expect(keptIn(h, spanOf('2026-12-13', 'week', 'sunday'), today)).toEqual({ done: 0, asked: 2 })
  })

  it('counts a monthly habit by whole months, and not in a week', () => {
    const h = habit('2026-10-01', { type: 'monthly', timesPerPeriod: 4 }, [
      ...days('2026-10-05', 2),
      ...days('2026-11-05', 6),
      '2026-12-01',
    ])
    expect(kept(h, '2026-11-30', 'week')).toBe('0 of 0')
    expect(kept(h, '2026-11-30', 'month')).toBe('4 of 4')
    expect(kept(h, today, 'month')).toBe('0 of 0')
    expect(kept(h, today, 'year')).toBe('6 of 8')
  })

  it('gives the weeks of a year the same sum as the year', () => {
    const h = habit(
      '2024-01-01',
      { type: 'weekdays', weekdays: [1, 2, 4, 6] },
      days('2024-01-01', 366).filter((_, i) => i % 3 === 0),
      [{ startsOn: '2024-05-08', endsOn: '2024-06-19' }],
    )
    const months = Array.from({ length: 12 }, (_, i) => `2024-${String(i + 1).padStart(2, '0')}-15`)
    const sum = months
      .map((day) => keptIn(h, spanOf(day, 'month', 'monday'), today))
      .reduce((a, b) => ({ done: a.done + b.done, asked: a.asked + b.asked }))
    expect(keptIn(h, spanOf('2024-07-01', 'year', 'monday'), today)).toEqual(sum)
  })

  it('says a percentage only from three planned days on, for one habit or all together', () => {
    expect(consistencyIn([{ done: 2, asked: 2 }])).toBeNull()
    expect(consistencyIn([])).toBeNull()
    expect(consistencyIn([{ done: 2, asked: 3 }])).toBe(67)
    // Not an average of averages: the daily habit weighs more.
    const both = [
      { done: 7, asked: 7 },
      { done: 0, asked: 1 },
    ]
    expect(consistencyIn(both)).toBe(88)
  })

  it('belongs to the times in which it was planned or done', () => {
    const week = (day: Day) => spanOf(day, 'week', 'monday')
    const h = habit('2026-12-16', { type: 'weekdays', weekdays: [3] }, ['2026-12-20'])
    expect(isUsedIn(h, week('2026-12-09'), today)).toBe(false)
    expect(isUsedIn(h, week('2026-12-16'), today)).toBe(true)
    expect(isUsedIn({ ...h, endedOn: '2026-12-19' }, week(today), today)).toBe(false)
    // Paused for all of it, or planned later in the week.
    const paused = { ...h, pauses: [{ startsOn: '2026-12-21', endsOn: null }] }
    expect(isUsedIn(paused, week(today), today)).toBe(false)
    expect(isUsedIn(h, week(today), '2026-12-22')).toBe(false)
  })
})
