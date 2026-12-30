import { expect, it } from 'vitest'
import { fullness } from './fullness'

it.each([
  [0, null],
  [19_999_999, null],
  [20_000_000, 80],
  [22_600_000, 90],
  // Never "100%" while something still fits, nor more than that.
  [24_999_999, 99],
  [25_000_000, 100],
  [26_500_000, 100],
])('%i of 25,000,000 bytes shows %s', (used, percent) => {
  expect(fullness({ used, limit: 25_000_000 })).toBe(percent)
})
