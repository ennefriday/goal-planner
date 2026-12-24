import { expect, it } from 'vitest'
import { rollParts } from './roll-parts'

it('finds the numbers that changed, and which way they went', () => {
  expect(rollParts('2 of 6 done', '3 of 6 done')).toEqual([
    { text: '3', from: '2', up: true },
    { text: ' of ' },
    { text: '6' },
    { text: ' done' },
  ])
  expect(rollParts('30%', '9%')).toEqual([{ text: '9', from: '30', up: false }, { text: '%' }])
  expect(rollParts('999 steps', '1,000 steps')[0]).toEqual({ text: '1,000', from: '999', up: true })
})

it('leaves words alone, and numbers that can’t be matched', () => {
  expect(rollParts('6 day streak', 'Paused')).toEqual([{ text: 'Paused' }])
  expect(rollParts('0 of 2 glasses', '1 of 2 glasses · 7 day streak').every((p) => !p.from)).toBe(
    true,
  )
  expect(rollParts('No steps yet', '40%').every((part) => !part.from)).toBe(true)
})
