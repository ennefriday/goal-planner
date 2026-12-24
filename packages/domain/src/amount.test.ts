import { describe, expect, it } from 'vitest'
import { addAmount } from './amount'

describe('adding an amount', () => {
  it.each([
    [0, 1, 1],
    [7, 1, 8],
    [0.1, 0.2, 0.3],
    [0.7, 0.1, 0.8],
    [1.005, 0.001, 1.006],
    [100.1, -100, 0.1],
    [0.3, -0.1, 0.2],
    [2, -2.5, -0.5],
    [999_999_999_999, 0.001, 999_999_999_999.001],
  ])('%s and %s make %s', (amount, step, total) => {
    expect(addAmount(amount, step)).toBe(total)
  })

  it('does not drift over many taps', () => {
    let total = 0
    for (let tap = 0; tap < 1000; tap++) total = addAmount(total, 0.1)
    expect(total).toBe(100)
  })
})
