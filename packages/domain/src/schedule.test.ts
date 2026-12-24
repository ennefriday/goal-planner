import { describe, expect, it } from 'vitest'
import type { Day } from './day'
import {
  firstDayOf,
  firstEffectiveDay,
  type HabitHistory,
  type HabitPlan,
  isScheduledOn,
  occasionsOf,
  recentDay,
  type Schedule,
  type ScheduleVersion,
  versionOn,
} from './schedule'

// 2026-12-21 is a Monday.
const from = (
  startsOn: Day,
  schedule: Schedule,
  weekStart: ScheduleVersion['weekStart'] = 'monday',
) => ({ ...schedule, startsOn, weekStart })

const habit = (
  versions: ScheduleVersion[],
  pauses: HabitPlan['pauses'] = [],
  firstDay = versions[0]?.startsOn ?? '2026-12-21',
): HabitPlan => ({ firstDay, versions, pauses })

it('a new habit starts on the first day it asks for something', () => {
  const day = '2026-12-23' // a Wednesday
  expect(firstDayOf({ type: 'daily' }, day)).toBe(day)
  expect(firstDayOf({ type: 'every_n_days', everyNDays: 3 }, day)).toBe(day)
  expect(firstDayOf({ type: 'weekdays', weekdays: [3] }, day)).toBe(day)
  expect(firstDayOf({ type: 'weekdays', weekdays: [1, 2] }, day)).toBe('2026-12-28')
})

describe('versionOn', () => {
  const daily = from('2026-12-01', { type: 'daily' })
  const weekly = from('2026-12-21', { type: 'weekly', timesPerPeriod: 3 })

  it('uses the newest version that has started', () => {
    expect(versionOn([daily, weekly], '2026-12-20')).toBe(daily)
    expect(versionOn([daily, weekly], '2026-12-21')).toBe(weekly)
    expect(versionOn([weekly, daily], '2026-12-25')).toBe(weekly)
  })

  it('has none before the first version, or without versions', () => {
    expect(versionOn([daily], '2026-11-30')).toBeUndefined()
    expect(versionOn([], '2026-12-25')).toBeUndefined()
  })

  it('takes the last of two changes made on one day', () => {
    const second = from('2026-12-21', { type: 'daily' })
    expect(versionOn([daily, weekly, second], '2026-12-22')).toBe(second)
  })
})

describe('isScheduledOn', () => {
  it('schedules every day, from the first day on', () => {
    const h = habit([from('2026-12-21', { type: 'daily' })])
    expect(isScheduledOn(h, '2026-12-20')).toBe(false)
    expect(isScheduledOn(h, '2026-12-21')).toBe(true)
    expect(isScheduledOn(h, '2027-01-01')).toBe(true)
  })

  it('never schedules a day before the habit began', () => {
    const h = habit([from('2026-12-01', { type: 'daily' })], [], '2026-12-10')
    expect(isScheduledOn(h, '2026-12-09')).toBe(false)
    expect(isScheduledOn(h, '2026-12-10')).toBe(true)
  })

  it('schedules only the chosen weekdays', () => {
    const h = habit([from('2026-12-21', { type: 'weekdays', weekdays: [1, 0] })])
    expect(isScheduledOn(h, '2026-12-21')).toBe(true)
    expect(isScheduledOn(h, '2026-12-22')).toBe(false)
    expect(isScheduledOn(h, '2026-12-27')).toBe(true)
  })

  it('counts every N days from the start of that version, across a leap day', () => {
    const h = habit([
      from('2028-02-20', { type: 'daily' }),
      from('2028-02-27', { type: 'every_n_days', everyNDays: 3 }),
    ])
    const days = ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01', '2028-03-04']
    expect(days.map((day) => isScheduledOn(h, day))).toEqual([true, false, false, true, true])
  })

  it('keeps the cycle when a later version names the day it counts from', () => {
    const every3: Schedule = { type: 'every_n_days', everyNDays: 3 }
    const first = from('2026-12-21', every3)
    // Only the target amount changed on the 25th, so the 27th stays scheduled.
    const kept = habit([first, { ...from('2026-12-25', every3), anchorOn: '2026-12-21' }])
    const restarted = habit([first, { ...from('2026-12-25', every3), anchorOn: null }])
    const days = ['2026-12-24', '2026-12-25', '2026-12-27', '2026-12-28']
    expect(days.map((day) => isScheduledOn(kept, day))).toEqual([true, false, true, false])
    expect(days.map((day) => isScheduledOn(restarted, day))).toEqual([true, true, false, true])
  })

  it('schedules nothing after the day the habit ended', () => {
    const h = { ...habit([from('2026-12-01', { type: 'daily' })]), endedOn: '2026-12-10' }
    expect(isScheduledOn(h, '2026-12-10')).toBe(true)
    expect(isScheduledOn(h, '2026-12-11')).toBe(false)
    expect(isScheduledOn({ ...h, endedOn: null }, '2026-12-11')).toBe(true)
  })

  it('lets a weekly or monthly habit be done on any day', () => {
    for (const type of ['weekly', 'monthly'] as const) {
      const h = habit([from('2026-12-21', { type, timesPerPeriod: 1 })])
      expect(isScheduledOn(h, '2026-12-24')).toBe(true)
    }
  })

  it('schedules nothing on paused days, first and last included', () => {
    const h = habit(
      [from('2026-12-01', { type: 'daily' })],
      [
        { startsOn: '2026-12-05', endsOn: '2026-12-06' },
        { startsOn: '2026-12-20', endsOn: null },
      ],
    )
    const days = [
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-20',
      '2027-02-01',
    ]
    expect(days.map((day) => isScheduledOn(h, day))).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
    ])
  })
})

describe('occasionsOf', () => {
  const done = (...days: Day[]) => days.map((day) => ({ day, done: true }))
  const history = (plan: HabitPlan, logs: HabitHistory['logs'] = []): HabitHistory => ({
    ...plan,
    logs,
  })

  it('gives one occasion for each scheduled day', () => {
    const h = habit([from('2026-12-21', { type: 'weekdays', weekdays: [1, 3] })])
    expect(occasionsOf(history(h, done('2026-12-21', '2026-12-22')), '2026-12-24')).toEqual([
      {
        unit: 'day',
        end: '2026-12-21',
        target: 1,
        done: 1,
        daysOpen: 1,
        daysPaused: 0,
        canBreak: true,
      },
      {
        unit: 'day',
        end: '2026-12-23',
        target: 1,
        done: 0,
        daysOpen: 1,
        daysPaused: 0,
        canBreak: true,
      },
    ])
  })

  it('gives one occasion for each week, the first and current ones included', () => {
    const h = habit([from('2026-12-10', { type: 'weekly', timesPerPeriod: 2 })])
    expect(occasionsOf(history(h, done('2026-12-13', '2026-12-14')), '2026-12-22')).toEqual([
      {
        unit: 'week',
        end: '2026-12-13',
        target: 2,
        done: 1,
        daysOpen: 4,
        daysPaused: 0,
        canBreak: false,
      },
      {
        unit: 'week',
        end: '2026-12-20',
        target: 2,
        done: 1,
        daysOpen: 7,
        daysPaused: 0,
        canBreak: true,
      },
      {
        unit: 'week',
        end: '2026-12-27',
        target: 2,
        done: 0,
        daysOpen: 2,
        daysPaused: 0,
        canBreak: true,
      },
    ])
  })

  it('makes one week of a week in which the target changed, with the lower target', () => {
    const h = habit([
      from('2026-12-14', { type: 'weekly', timesPerPeriod: 2 }),
      from('2026-12-17', { type: 'weekly', timesPerPeriod: 4 }),
    ])
    expect(occasionsOf(history(h, done('2026-12-14', '2026-12-18')), '2026-12-20')).toEqual([
      {
        unit: 'week',
        end: '2026-12-20',
        target: 2,
        done: 2,
        daysOpen: 7,
        daysPaused: 0,
        canBreak: true,
      },
    ])
  })

  it('makes one week of a week in which the first weekday changed', () => {
    const h = habit([
      from('2026-12-13', { type: 'weekly', timesPerPeriod: 2 }, 'sunday'),
      from('2026-12-16', { type: 'weekly', timesPerPeriod: 2 }, 'monday'),
    ])
    expect(occasionsOf(history(h, done('2026-12-13', '2026-12-20')), '2026-12-21')).toEqual([
      {
        unit: 'week',
        end: '2026-12-20',
        target: 2,
        done: 2,
        daysOpen: 8,
        daysPaused: 0,
        canBreak: true,
      },
      {
        unit: 'week',
        end: '2026-12-27',
        target: 2,
        done: 0,
        daysOpen: 1,
        daysPaused: 0,
        canBreak: true,
      },
    ])
  })

  it('ends a week early when the habit becomes daily', () => {
    const h = habit([
      from('2026-12-14', { type: 'weekly', timesPerPeriod: 3 }),
      from('2026-12-16', { type: 'daily' }),
    ])
    expect(occasionsOf(history(h, done('2026-12-14')), '2026-12-16')).toEqual([
      {
        unit: 'week',
        end: '2026-12-15',
        target: 3,
        done: 1,
        daysOpen: 2,
        // Wednesday to Sunday went to the new schedule.
        daysPaused: 5,
        canBreak: true,
      },
      {
        unit: 'day',
        end: '2026-12-16',
        target: 1,
        done: 0,
        daysOpen: 1,
        daysPaused: 0,
        canBreak: true,
      },
    ])
  })

  it('never asks a month for more days than it has', () => {
    const h = habit([from('2027-02-01', { type: 'monthly', timesPerPeriod: 31 })])
    expect(occasionsOf(history(h), '2027-03-01').map((o) => o.target)).toEqual([28, 31])
  })

  it('leaves out a week that was paused throughout', () => {
    const h = habit(
      [from('2026-12-07', { type: 'weekly', timesPerPeriod: 1 })],
      [{ startsOn: '2026-12-14', endsOn: '2026-12-20' }],
    )
    const all = occasionsOf(history(h, done('2026-12-15')), '2026-12-21')
    expect(all.map((o) => o.end)).toEqual(['2026-12-13', '2026-12-27'])
  })

  it('counts the paused days of a week', () => {
    const h = habit(
      [from('2026-12-14', { type: 'weekly', timesPerPeriod: 3 })],
      [{ startsOn: '2026-12-19', endsOn: null }],
    )
    expect(occasionsOf(history(h, done('2026-12-14', '2026-12-19')), '2026-12-21')).toEqual([
      {
        unit: 'week',
        end: '2026-12-20',
        target: 3,
        done: 1,
        daysOpen: 5,
        daysPaused: 2,
        canBreak: true,
      },
    ])
  })

  it('stops on the day the habit ended', () => {
    const weekly = habit([from('2026-12-14', { type: 'weekly', timesPerPeriod: 3 })])
    const h = { ...history(weekly, done('2026-12-14', '2026-12-17')), endedOn: '2026-12-16' }
    expect(occasionsOf(h, '2026-12-30')).toEqual([
      {
        unit: 'week',
        end: '2026-12-16',
        target: 3,
        done: 1,
        daysOpen: 3,
        daysPaused: 0,
        canBreak: false,
      },
    ])
  })

  it('is empty before the habit begins, or without versions', () => {
    const h = habit([from('2026-12-21', { type: 'daily' })])
    expect(occasionsOf(history(h), '2026-12-20')).toEqual([])
    expect(occasionsOf(history(habit([])), '2026-12-25')).toEqual([])
  })
})

describe('firstEffectiveDay', () => {
  it('is today, or tomorrow once today is ticked', () => {
    expect(firstEffectiveDay('2026-12-31', false)).toBe('2026-12-31')
    expect(firstEffectiveDay('2026-12-31', true)).toBe('2027-01-01')
  })
})

it('opens a day that can still be changed, and today instead of any other', () => {
  const open = (asked?: Day) => recentDay(asked, '2026-12-23')
  expect(open('2026-12-22')).toBe('2026-12-22')
  expect(open('2026-12-21')).toBe('2026-12-21')
  for (const other of ['2026-12-20', '2026-12-24', 'nonsense', undefined]) {
    expect(open(other)).toBe('2026-12-23')
  }
})
