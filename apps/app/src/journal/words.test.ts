import { expect, it } from 'vitest'
import { dayTitle, entriesWords } from './words'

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
