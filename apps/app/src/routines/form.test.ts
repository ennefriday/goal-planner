import type { RoutineDetails } from '@goalwren/data'
import { expect, it } from 'vitest'
import {
  changesOf,
  formOf,
  isChanged,
  newRoutineOf,
  newStep,
  STARTS,
  stepsError,
  withTyped,
} from './form'

const details = {
  routine: { name: 'Morning', time: '07:00', goalId: 'g1' },
  schedule: { type: 'weekdays', weekdays: [1, 3] },
  allSteps: [
    { id: 's1', habitId: 'h1', title: 'Read' },
    { id: 's2', habitId: null, title: 'Stretch' },
  ],
} as unknown as RoutineDetails

it('a starting point is a new routine with ordinary steps', () => {
  const form = formOf(undefined, 'Morning')
  expect(newRoutineOf(form)).toEqual({
    input: { name: 'Morning', schedule: { type: 'daily' }, time: null, goalId: null },
    steps: STARTS.Morning.map((title) => ({ title })),
  })
})

it('keeps what is still in the line for a new step, and drops steps without a name', () => {
  const form = { ...formOf(), name: 'Dawn', typed: ' Pray ', steps: [newStep('Walk'), newStep('')] }
  expect(newRoutineOf(withTyped(form)).steps).toEqual([{ title: 'Walk' }, { title: 'Pray' }])
  expect(withTyped({ ...formOf(), typed: '  ' })).toEqual(formOf())
})

it('an edit sends only what differs', () => {
  const before = formOf(details)
  expect(changesOf(before, before)).toEqual({ patch: {}, steps: undefined })
  expect(isChanged(before, before)).toBe(false)
  expect(changesOf({ ...before, time: null }, before)).toEqual({
    patch: { time: null },
    steps: undefined,
  })
  const [read, stretch] = before.steps
  if (!read || !stretch) throw new Error('no steps')
  expect(changesOf({ ...before, steps: [stretch, newStep('Tea'), read] }, before)).toEqual({
    patch: {},
    steps: [{ id: 's2', title: 'Stretch' }, { title: 'Tea' }, { id: 's1', habitId: 'h1' }],
  })
})

it('finds what is wrong with the steps', () => {
  expect(stepsError({ '': 'Add at least one step' })).toBe('Add at least one step')
  expect(stepsError({ '2.title': 'Too long' })).toBe('Too long')
  expect(stepsError({ name: 'Give it a name' })).toBeUndefined()
})
