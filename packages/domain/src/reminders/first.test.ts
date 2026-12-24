import { expect, it } from 'vitest'
import { hasOwnReminder } from './parts'
import { facts, habit, TODAY, task } from './testing'

it('knows whether the user has set anything that reminds', () => {
  expect(hasOwnReminder(facts())).toBe(false)
  expect(hasOwnReminder(facts({ habits: [habit({ times: [] })] }))).toBe(false)
  expect(hasOwnReminder(facts({ habits: [habit({ times: ['06:00'] })] }))).toBe(true)
  expect(hasOwnReminder(facts({ tasks: [task('No time', TODAY)] }))).toBe(false)
  const off = task('Off', TODAY, '12:00', { remind: 'off' })
  expect(hasOwnReminder(facts({ tasks: [off] }))).toBe(false)
  expect(hasOwnReminder(facts({ tasks: [off, task('Call', TODAY, '15:00')] }))).toBe(true)
})
