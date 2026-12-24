import { describe, expect, it } from 'vitest'
import { compareTasks, groupOf, nextWeek, sortsAfterMove } from './task-list'

// 2026-12-23 is a Wednesday.
const TODAY = '2026-12-23'

describe('groupOf', () => {
  it.each([
    [null, 'none'],
    ['2026-12-22', 'overdue'],
    [TODAY, 'today'],
    ['2026-12-24', 'week'],
    ['2026-12-27', 'week'],
    ['2026-12-28', 'later'],
  ])('%s is under %s', (day, group) => {
    expect(groupOf(day, TODAY, 'monday')).toBe(group)
  })

  it('ends the week on Saturday when it starts on Sunday', () => {
    expect(groupOf('2026-12-26', TODAY, 'sunday')).toBe('week')
    expect(groupOf('2026-12-27', TODAY, 'sunday')).toBe('later')
  })

  it('has nothing left this week on its last day', () => {
    expect(groupOf('2026-12-28', '2026-12-27', 'monday')).toBe('later')
  })
})

it('nextWeek is the first day of the next week', () => {
  expect(nextWeek(TODAY, 'monday')).toBe('2026-12-28')
  expect(nextWeek(TODAY, 'sunday')).toBe('2026-12-27')
  expect(nextWeek('2026-12-27', 'sunday')).toBe('2027-01-03')
})

it('compareTasks puts the own order first, then date, time, priority and age', () => {
  const task = (id: string, more = {}) => ({
    id,
    sort: null,
    dueDate: null,
    dueTime: null,
    priority: null,
    createdAt: '2026-12-01T10:00:00Z',
    ...more,
  })
  const tasks = [
    task('no date, newer', { createdAt: '2026-12-02T10:00:00Z' }),
    task('no date'),
    task('no date, high', { priority: 3 }),
    task('friday', { dueDate: '2026-12-25' }),
    task('thursday, any time', { dueDate: '2026-12-24' }),
    task('thursday, 3 pm', { dueDate: '2026-12-24', dueTime: '15:00' }),
    task('second', { sort: 2 }),
    task('first', { sort: 1.5, dueDate: '2027-01-01' }),
  ]
  expect(tasks.sort(compareTasks).map(({ id }) => id)).toEqual([
    'first',
    'second',
    'thursday, 3 pm',
    'thursday, any time',
    'friday',
    'no date, high',
    'no date',
    'no date, newer',
  ])
})

describe('sortsAfterMove', () => {
  const items = (...all: [string, number | null][]) => all.map(([id, sort]) => ({ id, sort }))

  it('changes only the moved item when there is room', () => {
    expect(sortsAfterMove(items(['a', 1], ['c', 3], ['b', 2]), 'c')).toEqual([
      { id: 'c', sort: 1.5 },
    ])
    expect(sortsAfterMove(items(['b', 2], ['a', 1]), 'b')).toEqual([{ id: 'b', sort: 0 }])
    expect(sortsAfterMove(items(['b', 2], ['a', 1]), 'a')).toEqual([{ id: 'a', sort: 3 }])
  })

  it('gives a place to the ones above it that had none, and leaves those below alone', () => {
    const moved = items(['a', null], ['b', null], ['d', null], ['c', null])
    expect(sortsAfterMove(moved, 'd')).toEqual([
      { id: 'a', sort: 1 },
      { id: 'b', sort: 2 },
      { id: 'd', sort: 3 },
    ])
    expect(sortsAfterMove(items(['b', null], ['a', null]), 'b')).toEqual([{ id: 'b', sort: 1 }])
    expect(sortsAfterMove(items(['a', 7], ['b', null], ['c', null]), 'b')).toEqual([
      { id: 'b', sort: 8 },
    ])
  })

  it('numbers everything again when no room is left', () => {
    const same = items(['a', 1], ['c', 5], ['b', 1])
    expect(sortsAfterMove(same, 'c')).toEqual([
      { id: 'a', sort: 1 },
      { id: 'c', sort: 2 },
      { id: 'b', sort: 3 },
    ])
  })

  it('still ends in the order on screen after many moves', () => {
    let list = items(['a', null], ['b', null], ['c', null], ['d', null], ['e', null])
    for (let n = 0; n < 300; n++) {
      const [moved] = list.splice((n * 7) % 5, 1)
      if (!moved) throw new Error('nothing moved')
      list.splice((n * 3) % 5, 0, moved)
      const changes = new Map(sortsAfterMove(list, moved.id).map(({ id, sort }) => [id, sort]))
      list = list.map(({ id, sort }) => ({ id, sort: changes.get(id) ?? sort }))
      const wanted = list.map(({ id }) => id)
      const sorted = list.toSorted((x, y) => (x.sort ?? 1e9) - (y.sort ?? 1e9))
      expect(sorted.map(({ id }) => id)).toEqual(wanted)
    }
  })

  it('ignores an item that is not in the list', () => {
    expect(sortsAfterMove(items(['a', 1]), 'gone')).toEqual([])
  })
})
