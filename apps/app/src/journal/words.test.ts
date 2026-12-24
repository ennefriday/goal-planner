import { expect, it } from 'vitest'
import { startIn } from './search-params'
import { dayTitle, entriesWords, weekTitle } from './words'

it('names a day the way people do', () => {
  const name = (day: string) => dayTitle(day, '2026-12-23', 'en-GB')
  expect(name('2026-12-23')).toBe('Today')
  expect(name('2026-12-22')).toBe('Yesterday')
  expect(name('2026-12-21')).toBe('Monday 21 December')
  expect(name('2025-12-23')).toBe('Tuesday, 23 December 2025')
  // An entry can be dated ahead.
  expect(name('2026-12-24')).toBe('Thursday 24 December')
})

it('counts entries', () => {
  expect([0, 1, 2].map(entriesWords)).toEqual(['Not used', '1 entry', '2 entries'])
})

it('names a reflection after its week', () => {
  expect(weekTitle('2026-12-21', 'en-GB')).toBe('My week, 21 – 27 December')
})

it('takes only a real day from the address as the week', () => {
  expect(startIn({ week: '2026-12-21' })).toEqual({ week: '2026-12-21', mood: undefined })
  for (const week of ['2026-02-30', 'last', 20261221, '<b>', '', ['2026-12-21']]) {
    expect(startIn({ week }), String(week)).toEqual({ week: undefined, mood: undefined })
  }
})
