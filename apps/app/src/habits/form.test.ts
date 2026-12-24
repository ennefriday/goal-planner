import type { HabitDetails } from '@goalwren/data'
import { describe, expect, it } from 'vitest'
import {
  changesOf,
  changesSchedule,
  formOf,
  isChanged,
  newHabitOf,
  nextTime,
  partOf,
  rhythmWords,
} from './form'

const water = formOf({
  habit: { name: 'Water', unit: 'glasses', categoryId: null },
  schedule: { type: 'weekly', timesPerPeriod: 3 },
  targetAmount: 8,
  times: [{ time: '06:00', followUps: 1 }],
} as unknown as HabitDetails)

describe('a new habit', () => {
  const read = { ...formOf(), name: 'Read' }

  it('is a daily tick unless something else is chosen', () => {
    expect(newHabitOf(read)).toMatchObject({ name: 'Read', schedule: { type: 'daily' }, times: [] })
    expect(newHabitOf(read)).not.toHaveProperty('kind')
  })

  it('counts once there is an amount or a unit', () => {
    expect(newHabitOf({ ...read, target: '2,5' })).toMatchObject({
      kind: 'amount',
      targetAmount: 2.5,
    })
    expect(newHabitOf({ ...read, unit: 'pages' })).toMatchObject({
      kind: 'amount',
      targetAmount: Number.NaN,
    })
  })
})

describe('an edit', () => {
  it('sends only what differs', () => {
    expect(isChanged(water, water)).toBe(false)
    expect(changesOf(water, water)).toEqual({})
    expect(changesOf({ ...water, name: 'Drink' }, water)).toEqual({ name: 'Drink' })
    expect(changesOf({ ...water, perWeek: '4', target: '6' }, water)).toEqual({
      schedule: { type: 'weekly', timesPerPeriod: 4 },
      targetAmount: 6,
    })
  })

  it('says when the schedule changes, and not when only the name does', () => {
    expect(changesSchedule({ ...water, name: 'Drink', perMonth: '9' }, water)).toBe(false)
    expect(changesSchedule({ ...water, rhythm: 'daily' }, water)).toBe(true)
    expect(changesSchedule({ ...water, target: '6' }, water)).toBe(true)
  })
})

it('reads the rhythm, or says that it is not finished', () => {
  expect(rhythmWords(water, 'monday')).toBe('3 times a week')
  expect(rhythmWords({ ...water, perWeek: '' }, 'monday')).toBe('Not chosen yet')
  expect(rhythmWords({ ...water, rhythm: 'weekdays', weekdays: [] }, 'monday')).toBe(
    'Not chosen yet',
  )
})

it('offers a time that is not taken', () => {
  expect(nextTime([])).toEqual({ time: '08:00', followUps: null })
  expect(nextTime([{ time: '08:00', followUps: null }]).time).toBe('12:00')
})

it.each([
  ['schedule.weekdays', 'schedule'],
  ['times.1.time', 'times'],
  ['targetAmount', 'target'],
  ['newArea', 'area'],
  ['name', undefined],
])('finds the part that holds %s', (field, part) => {
  expect(partOf(field)).toBe(part)
})
