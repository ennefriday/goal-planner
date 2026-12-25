import { expect, test } from 'vitest'
import { areaAt, DAYS, MISSED } from './year'

test('31 days were missed, as the page says', () => {
  expect(MISSED.size).toBe(31)
  for (const day of MISSED) expect(day).toBeLessThan(DAYS)
})

test('the sun stands in the sky, lying and upright', () => {
  for (const [n, m] of [
    [25, 15],
    [15, 25],
  ] as const) {
    expect(n * m - 10).toBe(DAYS)
    expect(areaAt(Math.floor(0.68 * n), Math.floor(0.36 * m), n, m)).toBe('education')
    expect(areaAt(0, 0, n, m)).toBe('career')
    expect(areaAt(0, m - 1, n, m)).toBe('spiritual')
  }
})
