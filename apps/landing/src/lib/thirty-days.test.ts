import { expect, test } from 'vitest'
import { labelOf, thirtyDays } from './thirty-days'

test('one missed day starts the streak again and keeps the best one', () => {
  const days = thirtyDays(new Set([18]))
  expect(days).toMatchObject({ now: 12, best: 17, done: 29 })
  expect(days.streaks.slice(15, 20)).toEqual([16, 17, 0, 1, 2])
  expect([16, 17, 18, 29].map((i) => labelOf(days, i))).toEqual(['17', '', '', '12'])
})

test('nothing missed, everything missed, and the last day missed', () => {
  expect(thirtyDays(new Set())).toMatchObject({ now: 30, best: 30, done: 30 })
  const all = thirtyDays(new Set(Array.from({ length: 30 }, (_, i) => i + 1)))
  expect(all).toMatchObject({ now: 0, best: 0, done: 0 })
  expect(thirtyDays(new Set([30]))).toMatchObject({ now: 0, best: 29, done: 29 })
})
