import { describe, expect, it } from 'vitest'
import { addDays } from './day'
import {
  countdownWords,
  deadlineWords,
  distanceWords,
  longDate,
  periodWords,
  shortDate,
  spanWords,
} from './deadline'

const TODAY = '2026-12-23'
const GB = 'en-GB'

it('gives the year only when a date could be mistaken without it', () => {
  expect(shortDate('2026-01-02', TODAY, GB)).toBe('2 Jan')
  expect(shortDate('2027-01-02', TODAY, GB)).toBe('2 Jan')
  expect(shortDate('2027-09-02', TODAY, GB)).toBe('2 Sept 2027')
  expect(shortDate('2025-12-30', TODAY, GB)).toBe('30 Dec 2025')
  expect(longDate('2027-01-02', TODAY, GB)).toBe('Saturday 2 January')
})

it.each([
  [0, 'Today'],
  [1, 'Tomorrow'],
  [2, 'In 2 days'],
  [12, 'In 12 days'],
  [59, 'In 8 weeks'],
  [60, 'In 2 months'],
  [200, 'In 7 months'],
  [800, 'In 2 years'],
  [-1, '1 day late'],
  [-3, '3 days late'],
  [-90, '3 months late'],
])('a goal due in %i days says "%s"', (days, words) => {
  expect(countdownWords(addDays(TODAY, days), TODAY)).toBe(words)
})

describe('how far away a day is', () => {
  it.each([
    [1, '1 day'],
    [14, '14 days'],
    [15, '2 weeks'],
    [59, '8 weeks'],
    [60, '2 months'],
    [365, '12 months'],
    [800, '2 years'],
  ])('%i days', (days, words) => expect(spanWords(days)).toBe(words))

  it.each([
    ['2026-12-23', 'today'],
    ['2026-12-24', 'tomorrow'],
    ['2026-12-22', 'yesterday'],
    ['2026-12-20', '3 days ago'],
    ['2027-01-13', 'in 3 weeks'],
  ])('%s', (day, words) => expect(distanceWords(day, TODAY)).toBe(words))
})

it('names a close day, and gives the date of any other', () => {
  expect(deadlineWords('2026-12-23', TODAY, GB)).toBe('today')
  expect(deadlineWords('2026-12-24', TODAY, GB)).toBe('tomorrow')
  expect(deadlineWords('2026-12-25', TODAY, GB)).toBe('25 Dec')
  expect(deadlineWords('2026-12-22', TODAY, GB)).toBe('22 Dec')
})

it('says a period with whatever dates there are', () => {
  expect(periodWords('2026-12-01', '2027-03-12', TODAY, GB)).toBe('1 Dec to 12 Mar')
  expect(periodWords('2026-12-01', '2026-12-01', TODAY, GB)).toBe('1 Dec')
  expect(periodWords('2026-12-01', null, TODAY, GB)).toBe('From 1 Dec')
  expect(periodWords(null, '2026-12-31', TODAY, GB)).toBe('Until 31 Dec')
  expect(periodWords(null, null, TODAY, GB)).toBeNull()
})
