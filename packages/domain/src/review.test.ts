import { expect, it } from 'vitest'
import { partOfDay } from './check-in'
import { dayOf, type WeekStart } from './day'
import { bestHabit, isWorthReview, keptInWeek, weekToReview, weekWords } from './review'
import type { HabitHistory, Schedule } from './schedule'
import { spanOf } from './span'

/** What is offered at a moment, for someone whose day ends at 3:00 unless said otherwise. */
const at = (
  moment: string,
  weekStart: WeekStart = 'monday',
  dayEndsAt = 180,
  zone = 'Africa/Lagos',
) => {
  const now = new Date(moment)
  const today = dayOf(now, zone, dayEndsAt)
  return weekToReview(today, partOfDay(today, now, zone), weekStart)?.start ?? null
}

it('is offered from the last evening of the week until two days later', () => {
  // 2026-12-27 is a Sunday. Lagos is an hour ahead.
  expect(at('2026-12-27T15:59:59Z')).toBeNull()
  expect(at('2026-12-27T16:00:00Z')).toBe('2026-12-21')
  expect(at('2026-12-28T09:00:00Z')).toBe('2026-12-21')
  expect(at('2026-12-29T22:59:00Z')).toBe('2026-12-21')
  expect(at('2026-12-30T09:00:00Z')).toBeNull()
  expect(at('2026-12-24T19:00:00Z')).toBeNull()
})

it('goes on after midnight for as long as the day does', () => {
  // 2:59 and 3:00 on Monday: still Sunday evening, and then Monday.
  expect(at('2026-12-28T01:59:00Z')).toBe('2026-12-21')
  expect(at('2026-12-28T02:00:00Z')).toBe('2026-12-21')
  // 2:59 and 3:00 on Wednesday.
  expect(at('2026-12-30T01:59:00Z')).toBe('2026-12-21')
  expect(at('2026-12-30T02:00:00Z')).toBeNull()
  // For someone whose day ends at midnight.
  expect(at('2026-12-29T23:01:00Z', 'monday', 0)).toBeNull()
})

it('follows the first day of the week, and crosses a year', () => {
  expect(at('2026-12-26T18:00:00Z', 'sunday')).toBe('2026-12-20')
  expect(at('2026-12-28T18:00:00Z', 'sunday')).toBe('2026-12-20')
  expect(at('2026-12-29T18:00:00Z', 'sunday')).toBeNull()
  expect(at('2027-01-03T17:00:00Z')).toBe('2026-12-28')
  expect(at('2027-01-05T17:00:00Z')).toBe('2026-12-28')
})

it('keeps to the clock on the wall on the day it changes', () => {
  // Berlin goes back to winter time on Sunday 25 October 2026. 17:00 is then 16:00 in UTC.
  expect(at('2026-10-25T15:59:00Z', 'monday', 0, 'Europe/Berlin')).toBeNull()
  expect(at('2026-10-25T16:00:00Z', 'monday', 0, 'Europe/Berlin')).toBe('2026-10-19')
  // And forward on Sunday 29 March 2026, when 17:00 is 15:00 in UTC.
  expect(at('2026-03-29T14:59:00Z', 'monday', 0, 'Europe/Berlin')).toBeNull()
  expect(at('2026-03-29T15:00:00Z', 'monday', 0, 'Europe/Berlin')).toBe('2026-03-23')
})

it('waits for the next week when someone has only just begun', () => {
  const week = spanOf('2026-12-24', 'week', 'monday')
  expect(isWorthReview('2026-12-25', week)).toBe(true)
  expect(isWorthReview('2026-12-26', week)).toBe(false)
  expect(isWorthReview('2026-12-28', week)).toBe(false)
  expect(isWorthReview('2025-01-01', week)).toBe(true)
  expect(isWorthReview(null, week)).toBe(false)
})

it('names the week', () => {
  const words = (day: string) => weekWords(spanOf(day, 'week', 'monday'), 'en-GB')
  expect(words('2026-12-24')).toBe('21 – 27 December')
  expect(words('2027-01-01')).toBe('28 December 2026 – 3 January 2027')
})

const WEEK = spanOf('2026-12-24', 'week', 'monday')
const habit = (schedule: Schedule, days: string[]): HabitHistory => ({
  firstDay: '2026-11-02',
  versions: [{ ...schedule, startsOn: '2026-11-02', weekStart: 'monday' }],
  pauses: [],
  logs: days.map((day) => ({ day, done: true })),
})
const from = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, n) => `2026-12-${first + n}`)

it('does not hold the last evening against a habit', () => {
  const daily = { type: 'daily' } as const
  const sunday = WEEK.end
  // Six of six, and Sunday is still open.
  expect(keptInWeek(habit(daily, from(21, 26)), WEEK, sunday)).toEqual({ done: 6, asked: 6 })
  expect(keptInWeek(habit(daily, from(21, 27)), WEEK, sunday)).toEqual({ done: 7, asked: 7 })
  expect(keptInWeek(habit(daily, from(21, 26)), WEEK, '2026-12-28')).toEqual({ done: 6, asked: 7 })
  // A target for the week counts once it is reached, and not before the week is over.
  const weekly = { type: 'weekly', timesPerPeriod: 3 } as const
  expect(keptInWeek(habit(weekly, from(21, 23)), WEEK, sunday)).toEqual({ done: 3, asked: 3 })
  expect(keptInWeek(habit(weekly, from(21, 21)), WEEK, '2026-12-28')).toEqual({ done: 1, asked: 3 })
})

it('names the habit with the largest part of its plan done, and none when nothing went well', () => {
  const week = (name: string, done: number, asked: number, days = done) => ({
    name,
    done,
    asked,
    days: from(21, 20 + days),
  })
  const best = (...habits: ReturnType<typeof week>[]) => bestHabit(habits)?.name
  expect(best(week('Six of seven', 6, 7), week('All three', 3, 3))).toBe('All three')
  expect(best(week('All three', 3, 3), week('All seven', 7, 7))).toBe('All seven')
  expect(best(week('Once', 1, 1), week('Three of seven', 3, 7))).toBeUndefined()
  expect(best()).toBeUndefined()
})
