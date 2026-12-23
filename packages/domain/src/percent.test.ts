import { expect, it } from 'vitest'
import { wholePercent } from './percent'

it('rounds a share to a whole percentage between 0 and 100', () => {
  expect(wholePercent(0)).toBe(0)
  expect(wholePercent(2 / 3)).toBe(67)
  expect(wholePercent(1)).toBe(100)
  expect(wholePercent(-0.2)).toBe(0)
  expect(wholePercent(1.4)).toBe(100)
})

it('says 100 only when everything is done', () => {
  expect(wholePercent(299 / 300)).toBe(99)
})
