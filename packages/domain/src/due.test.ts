import { expect, it } from 'vitest'
import { dateWords, dueWords } from './due'

const TODAY = '2026-12-23'

it.each([
  ['2026-12-23', 'Today'],
  ['2026-12-24', 'Tomorrow'],
  ['2026-12-22', 'Yesterday'],
  ['2026-12-25', 'Friday'],
  ['2026-12-29', 'Tuesday'],
  ['2026-12-30', 'Wed 30 Dec'],
  ['2026-12-18', 'Fri 18 Dec'],
  ['2027-01-08', 'Fri 8 Jan'],
  ['2027-12-24', 'Fri, 24 Dec 2027'],
])('%s reads as %s', (day, words) => {
  expect(dateWords(day, TODAY, 'en-GB').replace(',', '')).toBe(words.replace(',', ''))
})

it('adds the time', () => {
  expect(dueWords('2026-12-24', '15:00', TODAY, 'en-GB')).toBe('Tomorrow, 15:00')
  expect(dueWords('2026-12-24', null, TODAY, 'en-GB')).toBe('Tomorrow')
})
