import { describe, expect, it } from 'vitest'
import {
  dayByKey,
  dayToOpen,
  glanceWords,
  isInCalendar,
  lastPlannedDay,
  nearWords,
  weeksOf,
} from './calendar'
import { spanOf } from './span'

// A Wednesday.
const TODAY = '2026-12-23'
const month = (day: string) => spanOf(day, 'month', 'monday')

describe('weeksOf', () => {
  it('fills four to six rows of seven, and leaves days of other months out', () => {
    expect(weeksOf(month('2027-02-10'), 'monday')).toHaveLength(4)
    expect(weeksOf(month(TODAY), 'monday')).toHaveLength(5)
    expect(weeksOf(month('2026-08-10'), 'monday')).toHaveLength(6)
    const [first, ...rest] = weeksOf(month(TODAY), 'monday')
    expect(first).toEqual([
      null,
      '2026-12-01',
      ...Array.from({ length: 5 }, (_, i) => `2026-12-0${i + 2}`),
    ])
    expect(rest.at(-1)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ])
  })

  it('starts on the day the user chose, and a week is one row', () => {
    expect(weeksOf(month(TODAY), 'sunday')[0]?.slice(0, 3)).toEqual([null, null, '2026-12-01'])
    const week = weeksOf(spanOf(TODAY, 'week', 'sunday'), 'sunday')
    expect(week).toHaveLength(1)
    expect(week[0]?.[0]).toBe('2026-12-20')
    expect(week[0]?.[6]).toBe('2026-12-26')
  })
})

it('opens on today, or on the first day of another month', () => {
  expect(dayToOpen(month(TODAY), TODAY)).toBe(TODAY)
  expect(dayToOpen(month('2027-01-20'), TODAY)).toBe('2027-01-01')
})

it('moves with the keys of a date grid, also into another month', () => {
  const go = (key: string, day = TODAY) => dayByKey(key, day, 'monday')
  expect(go('ArrowLeft')).toBe('2026-12-22')
  expect(go('ArrowRight', '2026-12-31')).toBe('2027-01-01')
  expect(go('ArrowUp')).toBe('2026-12-16')
  expect(go('ArrowDown')).toBe('2026-12-30')
  expect(go('Home')).toBe('2026-12-21')
  expect(go('End')).toBe('2026-12-27')
  expect(go('Enter')).toBeUndefined()
  expect(go('constructor')).toBeUndefined()
})

it('has a first and last day, and shows habits for a year', () => {
  expect(isInCalendar('1900-01-01')).toBe(true)
  expect(isInCalendar('1899-12-31')).toBe(false)
  expect(isInCalendar('2200-01-01')).toBe(false)
  expect(lastPlannedDay(TODAY)).toBe('2027-12-23')
})

describe('glanceWords', () => {
  const day = (more: object) =>
    glanceWords(
      {
        day: TODAY,
        done: 0,
        planned: 0,
        shade: null,
        due: { tasks: 0, milestones: 0, goals: 0 },
        habitsAhead: 0,
        ...more,
      },
      '2026-12-24',
      'en-GB',
    )
  it('says what the shade and the marks show', () => {
    expect(day({})).toBe('Wednesday 23 December')
    expect(day({ done: 4, planned: 6, due: { tasks: 2, milestones: 0, goals: 0 } })).toBe(
      'Wednesday 23 December, 4 of 6 done, 2 tasks due',
    )
    expect(day({ planned: 1 })).toBe('Wednesday 23 December, 0 of 1 done')
    expect(day({ day: '2026-12-24', planned: 2 })).toBe('Thursday 24 December, today, 0 of 2 done')
    expect(
      day({ day: '2026-12-25', due: { tasks: 1, milestones: 1, goals: 2 }, habitsAhead: 4 }),
    ).toBe('Friday 25 December, 1 task due, 1 milestone due, 2 goals due, 4 habits')
  })
})

it('names the days around today', () => {
  expect(nearWords(TODAY, TODAY)).toBe('Today')
  expect(nearWords('2026-12-22', TODAY)).toBe('Yesterday')
  expect(nearWords('2026-12-24', TODAY)).toBe('Tomorrow')
  expect(nearWords('2026-12-25', TODAY)).toBeNull()
})
