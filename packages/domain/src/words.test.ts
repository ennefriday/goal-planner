import { describe, expect, it } from 'vitest'
import { spanOf } from './span'
import {
  amountWords,
  countWords,
  dayWords,
  parseNumber,
  partWords,
  scheduleWords,
  spanName,
  timeWords,
  weekdayName,
  weekdaysFrom,
} from './words'

const en = { locale: 'en-GB' }

describe('scheduleWords', () => {
  it.each([
    [{ type: 'daily' }, 'Every day'],
    [{ type: 'weekdays', weekdays: [1, 3, 5] }, 'Every Mon, Wed and Fri'],
    [{ type: 'weekdays', weekdays: [0, 6] }, 'Every Sat and Sun'],
    [{ type: 'weekdays', weekdays: [2] }, 'Every Tuesday'],
    [{ type: 'weekdays', weekdays: [1, 2, 3, 4, 5] }, 'Every weekday'],
    [{ type: 'weekdays', weekdays: [0, 1, 2, 3, 6] }, 'Every Mon, Tue, Wed, Sat and Sun'],
    [{ type: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] }, 'Every day'],
    [{ type: 'weekly', timesPerPeriod: 1 }, 'Once a week'],
    [{ type: 'weekly', timesPerPeriod: 3 }, '3 times a week'],
    [{ type: 'monthly', timesPerPeriod: 2 }, 'Twice a month'],
    [{ type: 'every_n_days', everyNDays: 3 }, 'Every 3 days'],
    [{ type: 'every_n_days', everyNDays: 1 }, 'Every day'],
  ] as const)('%j is "%s"', (schedule, words) => {
    expect(scheduleWords(schedule, en)).toBe(words)
  })

  it('adds the times, the way the device writes them', () => {
    const daily = { type: 'daily' } as const
    expect(scheduleWords(daily, { times: ['06:00'], ...en })).toBe('Every day at 6:00')
    expect(scheduleWords(daily, { times: ['06:00', '12:30', '18:00'], locale: 'en-NG' })).toBe(
      `Every day at ${timeWords('06:00', 'en-NG')}, ${timeWords('12:30', 'en-NG')} and ${timeWords('18:00', 'en-NG')}`,
    )
  })

  it('lists the days from the first day of the week', () => {
    const weekend = { type: 'weekdays', weekdays: [0, 6] } as const
    expect(scheduleWords(weekend, { weekStart: 'sunday', ...en })).toBe('Every Sun and Sat')
  })
})

describe('days, times and numbers', () => {
  it('follows the language', () => {
    expect(timeWords('18:05', 'en-GB')).toBe('18:05')
    expect(timeWords('18:05', 'en-US')).toMatch(/^6:05\sPM$/)
    const options = { weekday: 'long', day: 'numeric', month: 'long' } as const
    expect(dayWords('2026-12-23', options, 'de')).toBe('Mittwoch, 23. Dezember')
    expect(weekdayName(0, 'short', 'en-GB')).toBe('Sun')
    expect(weekdaysFrom('monday').map((day) => weekdayName(day, 'narrow', 'en-GB'))).toEqual([
      ...'MTWTFSS',
    ])
  })

  it('counts in words', () => {
    expect(amountWords(3, 8, 'glasses', 'en-GB')).toBe('3 of 8 glasses')
    expect(amountWords(2.5, 1000, null, 'en-GB')).toBe('2.5 of 1,000')
    expect(countWords(1, 'week')).toBe('1 week')
    expect(countWords(0, 'day')).toBe('0 days')
  })

  it.each([
    ['2,5', 2.5],
    [' 8 ', 8],
    ['10,000', 10_000],
    ['0,125', 0.125],
    ['', Number.NaN],
    ['many', Number.NaN],
  ])('reads "%s" as %d', (text, value) => {
    expect(parseNumber(text)).toBe(value)
  })
})

it('names a week, a month and a year, with the year only when it is another one', () => {
  const words = (day: string, unit: 'week' | 'month' | 'year', today = '2026-12-24') =>
    spanName(spanOf(day, unit, 'monday'), today, 'en-GB')
  expect(words('2026-12-24', 'week')).toBe('This week')
  expect(words('2026-12-24', 'month')).toBe('December')
  expect(words('2026-12-24', 'year')).toBe('2026')
  expect(words('2026-12-15', 'week')).toMatch(/^14\s–\s20 Dec$/)
  expect(words('2026-12-01', 'week')).toMatch(/^30 Nov\s–\s6 Dec$/)
  expect(words('2025-12-30', 'week')).toMatch(/^29 Dec 2025\s–\s4 Jan 2026$/)
  expect(words('2025-03-01', 'month')).toBe('March 2025')
})

it('names the parts of a week, a month and a year, short for under a bar and in full', () => {
  const words = (start: string, end: string, unit: 'week' | 'month' | 'year') =>
    partWords({ start, end }, unit, '2026-12-24', 'en-GB')
  expect(words('2026-12-21', '2026-12-21', 'week')).toEqual({ short: 'M', full: 'Mon 21 Dec' })
  expect(words('2026-12-24', '2026-12-24', 'week')).toEqual({ short: 'T', full: 'Today' })
  expect(words('2026-12-07', '2026-12-13', 'month')).toEqual({
    short: '7',
    full: expect.stringMatching(/^7\s?–\s?13 Dec$/),
  })
  expect(words('2026-11-01', '2026-11-01', 'month')).toEqual({ short: '1', full: '1 Nov' })
  expect(words('2026-11-01', '2026-11-30', 'year')).toEqual({ short: 'N', full: 'November' })
  expect(words('2025-11-01', '2025-11-30', 'year')).toEqual({ short: 'N', full: 'November 2025' })
})
