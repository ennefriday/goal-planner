import { describe, expect, it } from 'vitest'
import {
  inTimeOrder,
  isComplete,
  nextOpen,
  passedOver,
  runWords,
  type StepState,
  stepOf,
} from './routines'

const steps = (...states: (StepState | 'elsewhere')[]) =>
  states.map((state, index) => ({
    title: `Step ${index + 1}`,
    state: state === 'elsewhere' ? ('done' as const) : state,
    elsewhere: state === 'elsewhere',
  }))

describe('stepOf', () => {
  const ticked = { done: true, amount: null }
  const unticked = { done: false, amount: null }
  const one = { done: false, amount: 1 }

  it('a simple step is whatever was answered', () => {
    expect(stepOf(false, undefined).state).toBe('open')
    expect(stepOf(false, 'done').state).toBe('done')
    expect(stepOf(false, 'skipped').state).toBe('skipped')
  })

  it.each([
    [undefined, undefined, 'open', false],
    [undefined, ticked, 'done', true],
    ['done', ticked, 'done', false],
    // Unticked elsewhere after it was done here.
    ['done', unticked, 'open', false],
    ['done', undefined, 'open', false],
    ['skipped', undefined, 'skipped', false],
    ['skipped', ticked, 'done', true],
    // A habit that counts: some of the day's amount.
    ['done', one, 'done', false],
    [undefined, one, 'open', false],
    ['skipped', one, 'skipped', false],
    ['done', { done: false, amount: 0 }, 'open', false],
  ] as const)('a habit step answered %s with the log %o is %s', (answer, log, state, elsewhere) => {
    expect(stepOf(true, answer, log)).toEqual({ state, elsewhere })
  })
})

it('is complete once every step is done or skipped, and never without steps', () => {
  expect(isComplete(steps('done', 'skipped'))).toBe(true)
  expect(isComplete(steps('done', 'open'))).toBe(false)
  expect(isComplete([])).toBe(false)
})

it('goes to the next open step, then back to one that was left open', () => {
  expect(nextOpen(steps('open', 'open'))).toBe(0)
  expect(nextOpen(steps('done', 'elsewhere', 'open'), 0)).toBe(2)
  expect(nextOpen(steps('open', 'done', 'done'), 1)).toBe(0)
  expect(nextOpen(steps('done', 'skipped'), 0)).toBeNull()
  expect(nextOpen([])).toBeNull()
})

it('names what was passed over because it was done elsewhere', () => {
  const names = (all: ReturnType<typeof steps>, index: number) =>
    passedOver(all, index).map(({ title }) => title)
  expect(names(steps('elsewhere', 'elsewhere', 'open'), 2)).toEqual(['Step 1', 'Step 2'])
  expect(names(steps('elsewhere', 'done', 'open'), 2)).toEqual([])
  expect(names(steps('done', 'elsewhere', 'open'), 2)).toEqual(['Step 2'])
  expect(names(steps('open'), 0)).toEqual([])
})

it('says how far it is, and what was skipped once it is over', () => {
  expect(runWords(steps('done', 'skipped', 'open'))).toBe('2 of 3')
  expect(runWords(steps('done', 'elsewhere'))).toBe('2 of 2')
  expect(runWords(steps('done', 'skipped'))).toBe('2 of 2 · 1 skipped')
})

it('puts set times first, and keeps the given order otherwise', () => {
  const items = [
    { name: 'routine', time: '07:00' },
    { name: 'late', time: '21:00' },
    { name: 'habit', time: '07:00' },
    { name: 'any time', time: null },
    { name: 'early', time: '05:30' },
  ]
  expect(inTimeOrder(items, ({ time }) => time).map(({ name }) => name)).toEqual([
    'early',
    'routine',
    'habit',
    'late',
    'any time',
  ])
})
