import { describe, expect, it } from 'vitest'
import { addDays, type Day, type WeekStart } from './day'
import type { HabitHistory, Pause, Schedule, ScheduleVersion } from './schedule'
import { streakOf } from './streak'

// 2026-12-21 is a Monday.
const from = (startsOn: Day, schedule: Schedule, weekStart: WeekStart = 'monday') => ({
  ...schedule,
  startsOn,
  weekStart,
})

const daily: Schedule = { type: 'daily' }
const weekly = (timesPerPeriod: number): Schedule => ({ type: 'weekly', timesPerPeriod })
const monthly = (timesPerPeriod: number): Schedule => ({ type: 'monthly', timesPerPeriod })

/** Every day from one to another, both included. */
const range = (start: Day, end: Day): Day[] => {
  const days: Day[] = []
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day)
  return days
}

const habit = (
  versions: ScheduleVersion[],
  doneDays: Day[],
  pauses: Pause[] = [],
): HabitHistory => ({
  firstDay: versions[0]?.startsOn ?? '2026-12-01',
  versions,
  pauses,
  logs: doneDays.map((day) => ({ day, done: true })),
})

/** The current and best streak, as a pair. */
const streak = (h: HabitHistory, today: Day) => {
  const { current, best } = streakOf(h, today)
  return [current, best]
}

describe('streaks of days', () => {
  it('is zero for a new habit, before it begins, and without a schedule', () => {
    const none = { current: 0, best: 0, bests: { day: 0, week: 0, month: 0 } }
    const h = habit([from('2026-12-21', daily)], [])
    expect(streakOf(h, '2026-12-21')).toEqual({ unit: 'day', ...none })
    expect(streakOf(h, '2026-12-01')).toEqual({ unit: 'day', ...none })
    expect(streakOf(habit([], ['2026-12-21']), '2026-12-21')).toEqual({ unit: 'day', ...none })
  })

  it('counts scheduled days done in a row, across a new year', () => {
    const h = habit([from('2026-12-28', daily)], range('2026-12-28', '2027-01-02'))
    expect(streak(h, '2027-01-02')).toEqual([6, 6])
  })

  it('counts through a leap day', () => {
    const h = habit([from('2028-02-27', daily)], range('2028-02-27', '2028-03-01'))
    expect(streak(h, '2028-03-01')).toEqual([4, 4])
  })

  it('stays the same while today is open, and adds once today is done', () => {
    const versions = [from('2026-12-21', daily)]
    expect(streak(habit(versions, range('2026-12-21', '2026-12-23')), '2026-12-24')).toEqual([3, 3])
    expect(streak(habit(versions, range('2026-12-21', '2026-12-24')), '2026-12-24')).toEqual([4, 4])
  })

  it('breaks when one scheduled day ends undone, and keeps the best', () => {
    const doneDays = [...range('2026-12-01', '2026-12-05'), '2026-12-07', '2026-12-08']
    const h = habit([from('2026-12-01', daily)], doneDays)
    expect(streak(h, '2026-12-08')).toEqual([2, 5])
    expect(streak(h, '2026-12-10')).toEqual([0, 5])
  })

  it('joins up when a late tick fills the gap', () => {
    const doneDays = [...range('2026-12-01', '2026-12-05'), '2026-12-07']
    const versions = [from('2026-12-01', daily)]
    expect(streak(habit(versions, doneDays), '2026-12-07')).toEqual([1, 5])
    expect(streak(habit(versions, [...doneDays, '2026-12-06']), '2026-12-07')).toEqual([7, 7])
  })

  it('ignores ticks in the future, before the habit began, and logs that are not done', () => {
    const h = habit([from('2026-12-21', daily)], ['2026-12-20', '2026-12-21', '2026-12-23'])
    h.logs = [...h.logs, { day: '2026-12-22', done: false }]
    expect(streak(h, '2026-12-22')).toEqual([1, 1])
  })

  it('counts two logs on one day once', () => {
    const h = habit([from('2026-12-21', daily)], ['2026-12-21', '2026-12-21'])
    expect(streak(h, '2026-12-21')).toEqual([1, 1])
  })

  it('neither adds nor breaks on unscheduled days', () => {
    const versions = [from('2026-12-21', { type: 'weekdays', weekdays: [1, 3, 5] })]
    const doneDays = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-25']
    expect(streak(habit(versions, doneDays), '2026-12-27')).toEqual([3, 3])
    expect(streak(habit(versions, doneDays), '2026-12-29')).toEqual([0, 3])
  })

  it('does not let a tick on the wrong day stand in for a missed one', () => {
    const versions = [from('2026-12-21', { type: 'every_n_days', everyNDays: 3 })]
    expect(
      streak(habit(versions, ['2026-12-21', '2026-12-24', '2026-12-27']), '2026-12-29'),
    ).toEqual([3, 3])
    expect(
      streak(habit(versions, ['2026-12-21', '2026-12-25', '2026-12-27']), '2026-12-29'),
    ).toEqual([1, 1])
  })

  it('carries on over a pause, without counting ticks made during it', () => {
    const pauses = [{ startsOn: '2026-12-03', endsOn: '2026-12-10' }]
    const doneDays = [...range('2026-12-01', '2026-12-02'), '2026-12-05', '2026-12-11']
    const h = habit([from('2026-12-01', daily)], doneDays, pauses)
    expect(streak(h, '2026-12-11')).toEqual([3, 3])
  })

  it('holds while the habit is still paused', () => {
    const pauses = [{ startsOn: '2026-12-03', endsOn: null }]
    const h = habit([from('2026-12-01', daily)], range('2026-12-01', '2026-12-02'), pauses)
    expect(streak(h, '2027-02-01')).toEqual([2, 2])
  })
})

describe('streaks of weeks', () => {
  // Mondays: 30 Nov, 7 Dec, 14 Dec, 21 Dec.
  const versions = [from('2026-11-30', weekly(2))]
  const threeWeeks = [
    '2026-11-30',
    '2026-12-06',
    '2026-12-07',
    '2026-12-08',
    '2026-12-19',
    '2026-12-20',
  ]

  it('counts weeks that reached the target, leaving the current one open', () => {
    expect(streakOf(habit(versions, threeWeeks), '2026-12-27')).toEqual({
      unit: 'week',
      current: 3,
      best: 3,
      bests: { day: 0, week: 3, month: 0 },
    })
  })

  it('adds the current week as soon as it reaches the target, and only once', () => {
    const doneDays = [...threeWeeks, '2026-12-21']
    expect(streak(habit(versions, doneDays), '2026-12-22')).toEqual([3, 3])
    expect(streak(habit(versions, [...doneDays, '2026-12-22']), '2026-12-22')).toEqual([4, 4])
    expect(
      streak(habit(versions, [...doneDays, ...range('2026-12-22', '2026-12-26')]), '2026-12-26'),
    ).toEqual([4, 4])
  })

  it('breaks when a week ends below the target', () => {
    const doneDays = threeWeeks.filter((day) => day !== '2026-12-08')
    expect(streak(habit(versions, doneDays), '2026-12-13')).toEqual([1, 1])
    expect(streak(habit(versions, doneDays), '2026-12-14')).toEqual([0, 1])
    expect(streak(habit(versions, doneDays), '2026-12-21')).toEqual([1, 1])
  })

  it('counts a week that crosses into a new year once', () => {
    const h = habit([from('2026-12-28', weekly(2))], ['2026-12-31', '2027-01-01'])
    expect(streak(h, '2027-01-04')).toEqual([1, 1])
  })

  it('depends on which day the week starts', () => {
    // A Saturday, a Sunday and a Monday
    const doneDays = ['2026-12-05', '2026-12-06', '2026-12-07']
    const monday = habit([from('2026-11-30', weekly(2), 'monday')], doneDays)
    const sunday = habit([from('2026-11-29', weekly(2), 'sunday')], doneDays)
    expect(streak(monday, '2026-12-12')).toEqual([1, 1])
    expect(streak(sunday, '2026-12-12')).toEqual([1, 1])
    expect(streak(monday, '2026-12-06')).toEqual([1, 1])
    expect(streak(sunday, '2026-12-06')).toEqual([0, 0])
  })

  it('lets a first week that starts part-way add but not break', () => {
    const friday = [from('2026-12-11', weekly(2))]
    expect(streak(habit(friday, ['2026-12-11', '2026-12-13']), '2026-12-14')).toEqual([1, 1])
    expect(streak(habit(friday, ['2026-12-11', '2026-12-14', '2026-12-15']), '2026-12-21')).toEqual(
      [1, 1],
    )
  })

  it('breaks after a first week that starts on the first weekday', () => {
    const h = habit([from('2026-12-14', weekly(2))], ['2026-12-14'])
    expect(streak(h, '2026-12-21')).toEqual([0, 0])
  })

  it('passes over a week that was paused throughout', () => {
    const doneDays = [...threeWeeks.slice(0, 2), ...threeWeeks.slice(4)]
    const pauses = [{ startsOn: '2026-12-07', endsOn: '2026-12-13' }]
    expect(streak(habit(versions, doneDays, pauses), '2026-12-21')).toEqual([2, 2])
  })

  it('lets each paused day excuse one missing time, and no more', () => {
    // Week of 7 December, three times. Before it, a week that was met.
    const h = (doneInWeek: Day[], pause: Pause) =>
      habit(
        [from('2026-11-30', weekly(3))],
        [...range('2026-11-30', '2026-12-02'), ...doneInWeek],
        [pause],
      )
    const lastDay = { startsOn: '2026-12-13', endsOn: '2026-12-13' }
    const lastTwo = { startsOn: '2026-12-12', endsOn: '2026-12-13' }
    const lastThree = { startsOn: '2026-12-11', endsOn: '2026-12-13' }
    const after = '2026-12-14'
    expect(streak(h([], lastDay), after)).toEqual([0, 1])
    expect(streak(h(['2026-12-07'], lastDay), after)).toEqual([0, 1])
    expect(streak(h(['2026-12-07'], lastTwo), after)).toEqual([1, 1])
    expect(streak(h([], lastTwo), after)).toEqual([0, 1])
    expect(streak(h([], lastThree), after)).toEqual([1, 1])
    expect(streak(h(range('2026-12-07', '2026-12-09'), lastDay), after)).toEqual([2, 2])
  })

  it('does not count ticks made while paused towards the target', () => {
    const pauses = [{ startsOn: '2026-12-08', endsOn: '2026-12-08' }]
    expect(streak(habit(versions, threeWeeks, pauses), '2026-12-21')).toEqual([2, 2])
  })
})

describe('streaks of months', () => {
  it('counts months that reached the target, through February in a leap year', () => {
    const doneDays = [
      '2027-12-01',
      '2027-12-31',
      '2028-01-31',
      '2028-01-01',
      '2028-02-28',
      '2028-02-29',
    ]
    const h = habit([from('2027-12-01', monthly(2))], doneDays)
    expect(streakOf(h, '2028-03-31')).toMatchObject({ unit: 'month', current: 3, best: 3 })
    expect(streak(h, '2028-04-01')).toEqual([0, 3])
  })

  it('lets a first month that starts part-way add but not break', () => {
    const versions = [from('2026-11-20', monthly(3))]
    const december = ['2026-12-01', '2026-12-02', '2026-12-03']
    expect(streak(habit(versions, december), '2026-12-23')).toEqual([1, 1])
    const both = [...range('2026-11-20', '2026-11-22'), ...december]
    expect(streak(habit(versions, both), '2026-12-23')).toEqual([2, 2])
  })

  it('can keep a target of 31 in a shorter month', () => {
    const h = habit([from('2027-01-01', monthly(31))], range('2027-01-01', '2027-02-28'))
    expect(streak(h, '2027-03-01')).toEqual([2, 2])
  })
})

describe('schedule changes', () => {
  it('keeps judging older days by the schedule they had', () => {
    const versions = [
      from('2026-12-14', { type: 'weekdays', weekdays: [1, 3, 5] }),
      from('2026-12-21', daily),
    ]
    const doneDays = [
      '2026-12-14',
      '2026-12-16',
      '2026-12-18',
      ...range('2026-12-21', '2026-12-23'),
    ]
    expect(streak(habit(versions, doneDays), '2026-12-23')).toEqual([6, 6])
  })

  it('starts a new count when days become weeks, and keeps the old best', () => {
    const versions = [from('2026-12-01', daily), from('2026-12-17', weekly(2))]
    const doneDays = [...range('2026-12-01', '2026-12-16'), '2026-12-21', '2026-12-22']
    expect(streakOf(habit(versions, doneDays), '2026-12-23')).toEqual({
      unit: 'week',
      current: 1,
      best: 1,
      bests: { day: 16, week: 1, month: 0 },
    })
  })

  it('starts a new count when weeks become days, in the middle of a week', () => {
    const versions = [from('2026-12-07', weekly(2)), from('2026-12-16', daily)]
    const doneDays = ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-16', '2026-12-17']
    expect(streakOf(habit(versions, doneDays), '2026-12-17')).toEqual({
      unit: 'day',
      current: 2,
      best: 2,
      bests: { day: 2, week: 1, month: 0 },
    })
  })

  it('does not break on a week that a new schedule cut short', () => {
    const versions = [
      from('2026-12-01', daily),
      from('2026-12-14', weekly(3)),
      from('2026-12-16', daily),
    ]
    const doneDays = [...range('2026-12-01', '2026-12-14'), ...range('2026-12-16', '2026-12-22')]
    expect(streak(habit(versions, doneDays), '2026-12-22')).toEqual([20, 20])
  })

  it('does not save a week that was already lost by changing the kind of schedule', () => {
    // Two good weeks, then nothing. The change to daily comes on the last day, a Sunday.
    const done = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]
    const weeks = from('2026-12-07', weekly(3))
    // One tick for the new daily schedule must not stand in for the three that were missed.
    const late = habit(
      [weeks, from('2026-12-27', daily), from('2026-12-28', weekly(3))],
      [...done, '2026-12-27'],
    )
    expect(streak(late, '2026-12-28')).toEqual([0, 2])
    // On Friday three days were left, so the week could still have been met.
    const early = habit([weeks, from('2026-12-25', daily)], done)
    expect(streakOf(early, '2026-12-25').bests.week).toBe(2)
    const back = habit(
      [weeks, from('2026-12-25', daily), from('2026-12-26', weekly(3))],
      [...done, '2026-12-25'],
    )
    expect(streak(back, '2026-12-26')).toEqual([2, 2])
  })

  it('picks the old count up again after switching back, if nothing was missed', () => {
    const versions = [
      from('2026-12-01', daily),
      from('2026-12-07', weekly(1)),
      from('2026-12-14', daily),
    ]
    const days = [...range('2026-12-01', '2026-12-06'), '2026-12-14']
    expect(streak(habit(versions, [...days, '2026-12-09']), '2026-12-14')).toEqual([7, 7])
    expect(streak(habit(versions, days), '2026-12-14')).toEqual([1, 6])
  })

  it('adds a week in which the target changed if either target was met, and breaks if not', () => {
    const first = range('2026-12-07', '2026-12-10')
    const after = '2026-12-21'
    for (const [before, then] of [
      [2, 4],
      [4, 2],
    ] as const) {
      const versions = [from('2026-12-07', weekly(before)), from('2026-12-16', weekly(then))]
      const week = (...days: Day[]) => streak(habit(versions, [...first, ...days]), after)
      expect(week('2026-12-14', '2026-12-15')).toEqual([2, 2])
      expect(week('2026-12-14', '2026-12-18')).toEqual([2, 2])
      expect(week('2026-12-14')).toEqual([0, 1])
    }
  })

  it('excuses paused days in a week in which the target changed, by the lower target', () => {
    const versions = [from('2026-12-07', weekly(2)), from('2026-12-16', weekly(4))]
    const doneDays = ['2026-12-07', '2026-12-08', '2026-12-14']
    const pauses = [{ startsOn: '2026-12-20', endsOn: '2026-12-20' }]
    expect(streak(habit(versions, doneDays, pauses), '2026-12-21')).toEqual([1, 1])
    expect(streak(habit(versions, doneDays.slice(0, 2), pauses), '2026-12-21')).toEqual([0, 1])
  })

  it('breaks an unmet week in which the first weekday changed, even on its last day', () => {
    for (const day of ['2026-12-16', '2026-12-20']) {
      const versions = [from('2026-12-07', weekly(1), 'monday'), from(day, weekly(1), 'sunday')]
      expect(streak(habit(versions, ['2026-12-07']), '2026-12-21')).toEqual([0, 1])
    }
  })

  it('still breaks a week when the schedule is saved again unchanged', () => {
    const versions = [from('2026-12-07', weekly(2)), from('2026-12-16', weekly(2))]
    expect(streak(habit(versions, ['2026-12-07', '2026-12-08']), '2026-12-21')).toEqual([0, 1])
  })

  it('does not count one week twice when the first weekday changes', () => {
    const versions = [
      from('2026-12-07', weekly(1), 'monday'),
      from('2026-12-16', weekly(1), 'sunday'),
    ]
    const doneDays = ['2026-12-07', '2026-12-14', '2026-12-17', '2026-12-20']
    expect(streak(habit(versions, doneDays), '2026-12-21')).toEqual([3, 3])
  })

  it('does not break a week for a day it lost to a new first weekday', () => {
    // Every day was done. The Sunday now belongs to the next week, which leaves six for the target of 7.
    const versions = [
      from('2026-12-07', weekly(7), 'monday'),
      from('2026-12-20', weekly(7), 'sunday'),
    ]
    const all = range('2026-12-07', '2026-12-21')
    expect(streak(habit(versions, all), '2026-12-21')).toEqual([1, 1])
    const missedOne = all.filter((day) => day !== '2026-12-16')
    expect(streak(habit(versions, missedOne), '2026-12-21')).toEqual([0, 1])
  })

  it('ignores a change that starts later', () => {
    const versions = [from('2026-12-21', daily), from('2026-12-24', weekly(3))]
    expect(streakOf(habit(versions, ['2026-12-21', '2026-12-22']), '2026-12-22')).toMatchObject({
      unit: 'day',
      current: 2,
    })
  })
})

describe('ended habits', () => {
  const ended = (h: HabitHistory, endedOn: Day) => ({ ...h, endedOn })

  it('keeps the streak it had on the last day, ticked or not', () => {
    const h = habit([from('2026-12-01', daily)], range('2026-12-01', '2026-12-09'))
    expect(streak(ended(h, '2026-12-09'), '2027-03-01')).toEqual([9, 9])
    expect(streak(ended(h, '2026-12-10'), '2027-03-01')).toEqual([9, 9])
    expect(streak(ended(h, '2026-12-11'), '2027-03-01')).toEqual([0, 9])
  })

  it('adds the last week if it was met, and never breaks on it', () => {
    const h = habit([from('2026-12-07', weekly(2))], ['2026-12-07', '2026-12-08', '2026-12-14'])
    expect(streak(ended(h, '2026-12-16'), '2027-03-01')).toEqual([1, 1])
    h.logs = [...h.logs, { day: '2026-12-16', done: true }, { day: '2026-12-17', done: true }]
    expect(streak(ended(h, '2026-12-16'), '2027-03-01')).toEqual([2, 2])
  })

  it('keeps the unit of the schedule it ended with', () => {
    const h = habit([from('2026-12-01', daily), from('2026-12-12', weekly(2))], ['2026-12-10'])
    expect(streakOf(ended(h, '2026-12-10'), '2027-03-01')).toMatchObject({
      unit: 'day',
      current: 1,
    })
  })

  it('goes on as usual until the last day', () => {
    const h = habit([from('2026-12-01', daily)], range('2026-12-01', '2026-12-05'))
    expect(streak(ended(h, '2026-12-31'), '2026-12-06')).toEqual([5, 5])
    expect(streak(ended(h, '2026-12-31'), '2026-12-07')).toEqual([0, 5])
  })
})

describe('a year of 30 habits', () => {
  it('gives every habit the right streak', () => {
    const start = '2026-01-01'
    const today = '2026-12-31'
    const all = range(start, today)
    for (let i = 0; i < 30; i++) {
      // Habit i was missed once, i days before today.
      const missed = addDays(today, -i)
      const doneDays = all.filter((day) => day !== missed)
      const expected = i === 0 ? [364, 364] : [i, 364 - i]
      expect(streak(habit([from(start, daily)], doneDays), today)).toEqual(expected)
    }
  })
})
