import { describe, expect, it } from 'vitest'
import {
  changesOf,
  colourWords,
  datesWords,
  formOf,
  isChanged,
  measureWords,
  newGoalOf,
} from './form'

const goal = {
  title: 'Save',
  why: 'A house',
  notes: null,
  categoryId: 'a',
  progressMode: 'number',
  numberStart: null,
  numberTarget: 500,
  numberUnit: 'saved',
  startDate: null,
  targetDate: '2027-03-01',
} as Parameters<typeof formOf>[0]

it('a new goal needs nothing but its name', () => {
  expect(newGoalOf({ ...formOf(), title: 'Run' })).toEqual({ title: 'Run' })
})

describe('an edit', () => {
  const before = formOf(goal)
  it('sends only what differs', () => {
    expect(isChanged(formOf(goal), before)).toBe(false)
    expect(changesOf(before, before)).toEqual({})
    expect(changesOf({ ...before, why: '', targetDate: '', target: '1,000' }, before)).toEqual({
      why: '',
      targetDate: null,
      numberTarget: 1000,
    })
  })

  it('sends a colour of its own, and that it has none any more', () => {
    const coloured = formOf({ ...goal, color: 'personal' } as Parameters<typeof formOf>[0])
    expect(changesOf({ ...before, colour: 'personal' }, before)).toEqual({ color: 'personal' })
    expect(changesOf({ ...coloured, colour: null }, coloured)).toEqual({ color: null })
    expect(newGoalOf({ ...formOf(), title: 'Run', colour: 'mental' })).toEqual({
      title: 'Run',
      color: 'mental',
    })
  })

  it('leaves out numbers that are no longer used, however wrong', () => {
    const form = { ...before, measure: 'steps' as const, target: 'abc' }
    expect(changesOf(form, before)).toEqual({ progressMode: 'steps' })
    expect(changesOf({ ...form, measure: 'number' }, before)).toEqual({ numberTarget: Number.NaN })
  })
})

it('says what is chosen in words', () => {
  expect(datesWords(formOf())).toBe('No deadline')
  expect(datesWords(formOf(goal))).toMatch(/^By .*2027/)
  expect(colourWords(formOf(goal))).toBe('Same as its area')
  expect(colourWords({ ...formOf(), colour: 'personal' })).toBe('Teal')
  expect(measureWords(formOf())).toBe('By its steps')
  expect(measureWords(formOf(goal))).toBe('0 to 500 saved')
  expect(measureWords({ ...formOf(), measure: 'number' })).toBe('A number')
})
