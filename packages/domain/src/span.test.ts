import { expect, it } from 'vitest'
import { barsOf, soFar, spanOf, stepSpan, toCompareWith } from './span'

const THURSDAY = '2026-12-24'
const on = (day: string, unit: 'week' | 'month' | 'year', weekStart = 'monday' as const) =>
  spanOf(day, unit, weekStart)

it('is a whole calendar week, month or year', () => {
  expect(on(THURSDAY, 'week')).toEqual({ unit: 'week', start: '2026-12-21', end: '2026-12-27' })
  expect(spanOf(THURSDAY, 'week', 'sunday')).toMatchObject({ start: '2026-12-20' })
  expect(on('2028-02-10', 'month')).toMatchObject({ start: '2028-02-01', end: '2028-02-29' })
  expect(on(THURSDAY, 'year')).toMatchObject({ start: '2026-01-01', end: '2026-12-31' })
})

it('steps to the one before and after, across years', () => {
  expect(stepSpan(on('2027-01-02', 'week'), -1, 'monday')).toEqual(on('2026-12-22', 'week'))
  expect(stepSpan(on('2026-03-31', 'month'), -1, 'monday')).toEqual(on('2026-02-01', 'month'))
  expect(stepSpan(on(THURSDAY, 'month'), 1, 'monday')).toEqual(on('2027-01-15', 'month'))
  expect(stepSpan(on(THURSDAY, 'year'), -1, 'monday')).toEqual(on('2025-06-01', 'year'))
})

it('has begun up to today, today included', () => {
  expect(soFar(on(THURSDAY, 'week'), THURSDAY)).toEqual({ start: '2026-12-21', end: THURSDAY })
  expect(soFar(on('2026-12-15', 'week'), THURSDAY)).toEqual({
    start: '2026-12-14',
    end: '2026-12-20',
  })
  expect(soFar(on('2026-12-30', 'week'), THURSDAY)).toBeNull()
})

it('is compared with as many days of the one before', () => {
  const before = (day: string, unit: 'week' | 'month' | 'year', today: string) =>
    toCompareWith(on(day, unit), today, 'monday')
  expect(before(THURSDAY, 'week', THURSDAY)).toEqual({ start: '2026-12-14', end: '2026-12-17' })
  // Once it is over, whole with whole, however many days a month has.
  expect(before('2026-03-10', 'month', THURSDAY)).toEqual({
    start: '2026-02-01',
    end: '2026-02-28',
  })
  // The 30th day of March has no partner in February.
  expect(before('2026-03-30', 'month', '2026-03-30')).toEqual({
    start: '2026-02-01',
    end: '2026-02-28',
  })
  expect(before('2026-12-30', 'week', THURSDAY)).toBeNull()
})

it('is drawn as days, weeks or months that fill it without a gap', () => {
  expect(barsOf(on(THURSDAY, 'week'), 'monday')).toHaveLength(7)
  expect(barsOf(on('2026-12-01', 'month'), 'monday')).toEqual([
    { start: '2026-12-01', end: '2026-12-06' },
    { start: '2026-12-07', end: '2026-12-13' },
    { start: '2026-12-14', end: '2026-12-20' },
    { start: '2026-12-21', end: '2026-12-27' },
    { start: '2026-12-28', end: '2026-12-31' },
  ])
  const months = barsOf(on(THURSDAY, 'year'), 'monday')
  expect(months).toHaveLength(12)
  expect(months[1]).toEqual({ start: '2026-02-01', end: '2026-02-28' })
  expect(months.at(-1)?.end).toBe('2026-12-31')
})
