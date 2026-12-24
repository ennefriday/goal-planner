import { describe, expect, it } from 'vitest'
import { addDays, dayOf, daysBetween, momentOf, monthOf, parseDay, weekdayOf, weekOf } from './day'

const at = (iso: string) => new Date(iso)

describe('dayOf', () => {
  it('uses the local date, not the UTC date', () => {
    expect(dayOf(at('2026-12-23T23:30:00Z'), 'Africa/Lagos')).toBe('2026-12-24')
    expect(dayOf(at('2026-12-24T02:00:00Z'), 'America/New_York')).toBe('2026-12-23')
  })

  it('gives the same moment a different day in different places', () => {
    const moment = at('2026-06-01T11:30:00Z')
    expect(dayOf(moment, 'Pacific/Kiritimati')).toBe('2026-06-02')
    expect(dayOf(moment, 'Pacific/Pago_Pago')).toBe('2026-06-01')
  })

  it('keeps late nights in the day before when the day ends later', () => {
    const late = at('2026-12-24T01:59:00Z') // 02:59 in Lagos
    expect(dayOf(late, 'Africa/Lagos', 180)).toBe('2026-12-23')
    expect(dayOf(at('2026-12-24T02:00:00Z'), 'Africa/Lagos', 180)).toBe('2026-12-24')
  })

  it('steps back across a month and a year', () => {
    expect(dayOf(at('2027-01-01T00:30:00Z'), 'UTC', 120)).toBe('2026-12-31')
  })

  it('is right on the days the clocks change', () => {
    // New York skips 02:00 to 03:00 on 8 March 2026 and repeats 01:00 to 02:00 on 1 November 2026
    expect(dayOf(at('2026-03-08T07:30:00Z'), 'America/New_York', 180)).toBe('2026-03-08')
    expect(dayOf(at('2026-11-01T06:30:00Z'), 'America/New_York', 120)).toBe('2026-10-31')
    expect(dayOf(at('2026-11-02T04:59:00Z'), 'America/New_York')).toBe('2026-11-01')
  })
})

describe('momentOf', () => {
  it.each([
    ['2026-12-23', '06:00', 'Africa/Lagos', '2026-12-23T05:00:00Z'],
    ['2026-12-23', '06:00', 'America/New_York', '2026-12-23T11:00:00Z'],
    ['2026-01-01', '00:00', 'Pacific/Kiritimati', '2025-12-31T10:00:00Z'],
    // The day the clocks change, before and after they do.
    ['2026-03-08', '01:59', 'America/New_York', '2026-03-08T06:59:00Z'],
    ['2026-03-08', '06:00', 'America/New_York', '2026-03-08T10:00:00Z'],
    ['2026-11-01', '06:00', 'America/New_York', '2026-11-01T11:00:00Z'],
    // Skipped: 02:30 comes at 03:30.
    ['2026-03-08', '02:30', 'America/New_York', '2026-03-08T07:30:00Z'],
    ['2026-03-29', '02:30', 'Europe/Berlin', '2026-03-29T01:30:00Z'],
    ['2026-10-04', '02:15', 'Australia/Lord_Howe', '2026-10-03T15:45:00Z'],
    // Shown twice: the first one.
    ['2026-11-01', '01:30', 'America/New_York', '2026-11-01T05:30:00Z'],
    ['2026-10-25', '02:30', 'Europe/Berlin', '2026-10-25T00:30:00Z'],
    ['2026-04-05', '01:45', 'Australia/Lord_Howe', '2026-04-04T14:45:00Z'],
  ])('%s %s in %s', (day, time, timeZone, moment) => {
    expect(momentOf(day, time, timeZone)).toEqual(at(moment))
  })
})

describe('day arithmetic', () => {
  it('adds and subtracts calendar days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('counts days between two dates, across clock changes', () => {
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30)
    expect(daysBetween('2026-12-24', '2026-12-23')).toBe(-1)
  })
})

describe('weeks and months', () => {
  it('knows the weekday, with Sunday as 0', () => {
    expect(weekdayOf('2026-12-20')).toBe(0)
    expect(weekdayOf('2026-12-23')).toBe(3)
    expect(weekdayOf('2028-02-29')).toBe(2)
  })

  it('finds the week around a day, from either first day', () => {
    expect(weekOf('2026-12-20', 'monday')).toEqual({ start: '2026-12-14', end: '2026-12-20' })
    expect(weekOf('2026-12-20', 'sunday')).toEqual({ start: '2026-12-20', end: '2026-12-26' })
    expect(weekOf('2026-12-21', 'monday')).toEqual({ start: '2026-12-21', end: '2026-12-27' })
  })

  it('keeps a week whole across a new year', () => {
    expect(weekOf('2027-01-01', 'monday')).toEqual({ start: '2026-12-28', end: '2027-01-03' })
  })

  it('finds the month around a day', () => {
    expect(monthOf('2026-12-31')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(monthOf('2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(monthOf('2028-02-10')).toEqual({ start: '2028-02-01', end: '2028-02-29' })
  })
})

it.each(['2026-02-30', '2026-99-99', '2026-1-1', 'today', '', 5, null, undefined])(
  'finds no day in %j',
  (text) => {
    expect(parseDay(text)).toBeUndefined()
  },
)
it('finds a day that exists', () => {
  expect(parseDay('2028-02-29')).toBe('2028-02-29')
})
