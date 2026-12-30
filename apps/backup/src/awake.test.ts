import { expect, it } from 'vitest'
import { warning } from './awake.ts'

const after = (days: number) =>
  warning(new Date('2027-01-01T12:00:00Z'), new Date(Date.UTC(2027, 0, 1 + days, 13)))

it('is quiet for 49 days, and then says how long is left', () => {
  expect(after(0)).toBeNull()
  expect(after(49)).toBeNull()
  expect(after(50)).toContain('for 50 days. In 10 days')
  expect(after(75)).toContain('In 0 days')
})
