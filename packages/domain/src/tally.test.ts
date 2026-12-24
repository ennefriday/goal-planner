import { expect, it } from 'vitest'
import { barsOf, spanOf } from './span'
import { daysCheckedIn, onTime, perBar } from './tally'

it('puts each day in its bar, also in a week across two years', () => {
  const week = spanOf('2027-01-01', 'week', 'monday')
  const days = ['2026-12-27', '2026-12-28', '2026-12-31', '2027-01-01', '2027-01-01', '2027-01-04']
  expect(perBar(barsOf(week, 'monday'), days)).toEqual([1, 0, 0, 1, 2, 0, 0])
  const year = spanOf('2027-01-01', 'year', 'monday')
  expect(perBar(barsOf(year, 'monday'), days)).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
})

it('is on time on the due date itself, and says nothing about tasks without one', () => {
  const task = (completedDay: string, dueDate: string | null) => ({ completedDay, dueDate })
  expect(
    onTime([
      task('2026-12-20', '2026-12-21'),
      task('2026-12-21', '2026-12-21'),
      task('2026-12-22', '2026-12-21'),
      task('2026-12-22', null),
    ]),
  ).toEqual({ count: 2, of: 3 })
  expect(onTime([task('2026-12-22', null)])).toEqual({ count: 0, of: 0 })
})

it('counts check-ins of the days that ended since the first one', () => {
  const december = { start: '2026-12-01', end: '2026-12-31' }
  const count = (days: string[], first: string, today = '2026-12-10') =>
    daysCheckedIn(days, december, first, today)
  expect(count(['2026-12-02', '2026-12-04'], '2026-10-01')).toEqual({ count: 2, of: 9 })
  // Today is still open, and counts as soon as it is there.
  expect(count(['2026-12-02', '2026-12-10'], '2026-10-01')).toEqual({ count: 2, of: 10 })
  // Nobody missed the days before they began.
  expect(count(['2026-12-08'], '2026-12-08')).toEqual({ count: 1, of: 2 })
  expect(count(['2026-12-10'], '2026-12-10')).toEqual({ count: 1, of: 1 })
  // Once the month is over, all of it.
  expect(count(['2026-12-02'], '2026-10-01', '2027-03-01')).toEqual({ count: 1, of: 31 })
})
