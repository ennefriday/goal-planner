import { expect, it } from 'vitest'
import { markFor } from './sync-mark'

it.each([
  ['idle', false, null],
  ['syncing', false, 'syncing'],
  ['offline', false, 'offline'],
  ['offline', true, 'offline'],
  // Between two tries and during one: the same mark.
  ['idle', true, 'failing'],
  ['syncing', true, 'failing'],
  ['signed_out', true, 'failing'],
] as const)('%s, failing %s: %s', (phase, failing, mark) => {
  expect(markFor({ phase, failing })).toBe(mark)
})
