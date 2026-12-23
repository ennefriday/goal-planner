import { describe, expect, it } from 'vitest'
import { addDays, dayOf, daysBetween } from './day'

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
