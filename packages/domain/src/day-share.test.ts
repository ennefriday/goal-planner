import { describe, expect, it } from 'vitest'
import { daySharesOf } from './day-share'
import type { HabitHistory, Schedule } from './schedule'

// 2026-12-21 is a Monday, 2026-12-23 a Wednesday.
const TODAY = '2026-12-23'
const FIRST = '2026-12-14'
const habit = (
  schedule: Schedule,
  doneOn: string[] = [],
  more: Partial<HabitHistory> = {},
): HabitHistory => ({
  firstDay: FIRST,
  versions: [{ ...schedule, startsOn: FIRST, weekStart: 'monday' }],
  pauses: [],
  logs: doneOn.map((day) => ({ day, done: true })),
  ...more,
})
const daily = (...doneOn: string[]) => habit({ type: 'daily' }, doneOn)
const on = (habits: HabitHistory[], day: string) => {
  const [share] = daySharesOf(habits, { start: day, end: day }, TODAY)
  return share && [share.done, share.planned, share.shade]
}

describe('daySharesOf', () => {
  const DAY = '2026-12-21'

  it('has four steps: none, up to half, more than half, all', () => {
    const habits = (done: number, planned: number) =>
      Array.from({ length: planned }, (_, i) => (i < done ? daily(DAY) : daily()))
    expect(on(habits(0, 4), DAY)).toEqual([0, 4, 0])
    expect(on(habits(1, 4), DAY)).toEqual([1, 4, 1])
    expect(on(habits(2, 4), DAY)).toEqual([2, 4, 1])
    expect(on(habits(3, 4), DAY)).toEqual([3, 4, 2])
    expect(on(habits(4, 4), DAY)).toEqual([4, 4, 3])
    expect(on(habits(29, 30), DAY)).toEqual([29, 30, 2])
  })

  it('is blank with nothing planned, which is not the same as none done', () => {
    const weekdays = habit({ type: 'weekdays', weekdays: [1] })
    expect(on([], DAY)).toEqual([0, 0, null])
    expect(on([weekdays], '2026-12-22')).toEqual([0, 0, null])
    expect(on([weekdays], DAY)).toEqual([0, 1, 0])
    expect(on([daily()], '2026-12-13')).toEqual([0, 0, null])
  })

  it('never calls today missing, and says nothing about days ahead', () => {
    expect(on([daily(), daily()], TODAY)).toEqual([0, 2, null])
    expect(on([daily(TODAY), daily()], TODAY)).toEqual([1, 2, 1])
    expect(on([daily()], '2026-12-24')).toEqual([0, 0, null])
  })

  it('leaves out paused days, days after the end, and ticks on a day off', () => {
    const paused = habit({ type: 'daily' }, [], { pauses: [{ startsOn: DAY, endsOn: DAY }] })
    expect(on([paused], DAY)).toEqual([0, 0, null])
    expect(on([paused], '2026-12-22')).toEqual([0, 1, 0])
    const ended = habit({ type: 'daily' }, [], { endedOn: '2026-12-20' })
    expect(on([ended], '2026-12-20')).toEqual([0, 1, 0])
    expect(on([ended], DAY)).toEqual([0, 0, null])
    const dayOff = habit({ type: 'weekdays', weekdays: [2] }, [DAY])
    expect(on([dayOff], DAY)).toEqual([0, 0, null])
  })

  it('counts a habit of so many times a week or month only where it was done', () => {
    const weekly = habit({ type: 'weekly', timesPerPeriod: 3 }, [DAY])
    const monthly = habit({ type: 'monthly', timesPerPeriod: 3 }, [DAY])
    expect(on([weekly, monthly, daily()], DAY)).toEqual([2, 3, 2])
    expect(on([weekly, monthly, daily()], '2026-12-22')).toEqual([0, 1, 0])
    expect(on([weekly], '2026-12-22')).toEqual([0, 0, null])
  })

  it('judges each day by the schedule that applied on it', () => {
    const changed = habit({ type: 'daily' }, [], {
      versions: [
        { type: 'daily', startsOn: FIRST, weekStart: 'monday' },
        { type: 'weekdays', weekdays: [5], startsOn: DAY, weekStart: 'monday' },
      ],
    })
    expect(
      daySharesOf([changed], { start: '2026-12-19', end: '2026-12-22' }, TODAY).map(
        ({ planned }) => planned,
      ),
    ).toEqual([1, 1, 0, 0])
  })
})
