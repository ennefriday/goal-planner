import { expect, it } from 'vitest'
import { partOfDay } from './check-in'
import { dayOf, type WeekStart } from './day'
import { isWorthReview, weekToReview, weekWords } from './review'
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
