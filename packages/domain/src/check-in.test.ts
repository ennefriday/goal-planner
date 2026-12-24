import { expect, it } from 'vitest'
import { checkInCard, type PartOfDay, partOfDay, tasksToChoose, toggleTop } from './check-in'

const DAY = '2026-12-23'
/** The part of the day in Lagos, an hour ahead of UTC all year. */
const at = (local: string, day = DAY) =>
  partOfDay(day, new Date(`${local}:00+01:00`), 'Africa/Lagos')

it('is morning until noon, evening from five, and neither in between', () => {
  expect(at('2026-12-23T00:00')).toBe('morning')
  expect(at('2026-12-23T11:59')).toBe('morning')
  expect(at('2026-12-23T12:00')).toBe('midday')
  expect(at('2026-12-23T16:59')).toBe('midday')
  expect(at('2026-12-23T17:00')).toBe('evening')
  expect(at('2026-12-23T23:59')).toBe('evening')
})

it('stays evening after midnight for as long as the user’s day lasts', () => {
  expect(at('2026-12-24T00:30')).toBe('evening')
  expect(at('2026-12-24T04:59')).toBe('evening')
  // The day has ended by then, so the next one is on screen.
  expect(at('2026-12-24T00:30', '2026-12-24')).toBe('morning')
})

it('goes by the clock where the user is', () => {
  const moment = new Date('2026-12-23T16:30:00Z')
  expect(partOfDay(DAY, moment, 'Africa/Lagos')).toBe('evening')
  expect(partOfDay(DAY, moment, 'Europe/London')).toBe('midday')
  expect(partOfDay(DAY, moment, 'America/New_York')).toBe('morning')
  // Just flown west over midnight: the day on screen has not begun here.
  expect(partOfDay('2026-12-24', new Date('2026-12-24T01:00:00Z'), 'America/New_York')).toBe(
    'midday',
  )
})

it('goes by the clock on days when it changes', () => {
  const paris = (moment: string, day: string) => partOfDay(day, new Date(moment), 'Europe/Paris')
  // The day of 23 hours, then the one of 25.
  expect(paris('2026-03-29T09:59:00Z', '2026-03-29')).toBe('morning')
  expect(paris('2026-03-29T10:00:00Z', '2026-03-29')).toBe('midday')
  expect(paris('2026-10-25T15:59:00Z', '2026-10-25')).toBe('midday')
  expect(paris('2026-10-25T16:00:00Z', '2026-10-25')).toBe('evening')
})

type CheckIn = Parameters<typeof checkInCard>[1]
const none: CheckIn = { morningAt: null, mood: null }
const morning = { morningAt: '2026-12-23T07:00:00Z', mood: null }
const evening = { morningAt: null, mood: 4 }
const card = (part: PartOfDay, checkIn: CheckIn, putAway: Parameters<typeof checkInCard>[2] = []) =>
  checkInCard(part, checkIn, putAway)

it('asks in the morning and in the evening, and not in between', () => {
  for (const checkIn of [null, none]) {
    expect(card('morning', checkIn)).toEqual({ half: 'morning', done: false })
    expect(card('midday', checkIn)).toBeNull()
    expect(card('evening', checkIn)).toEqual({ half: 'evening', done: false })
  }
})

it('a morning that was started can be changed until the evening', () => {
  expect(card('morning', morning)).toEqual({ half: 'morning', done: true })
  expect(card('midday', morning)).toEqual({ half: 'morning', done: true })
  expect(card('evening', morning)).toEqual({ half: 'evening', done: false })
})

it('a finished evening stays, also when the clock goes back', () => {
  for (const part of ['morning', 'midday', 'evening'] as const) {
    expect(card(part, evening)).toEqual({ half: 'evening', done: true })
    expect(card(part, { ...morning, mood: 1 })).toEqual({ half: 'evening', done: true })
  }
})

it('puts the morning and the evening away each on their own', () => {
  expect(card('morning', none, ['morning'])).toBeNull()
  expect(card('midday', morning, ['morning'])).toBeNull()
  expect(card('evening', none, ['morning'])).toEqual({ half: 'evening', done: false })
  expect(card('evening', evening, ['evening'])).toBeNull()
  expect(card('morning', none, ['evening'])).toEqual({ half: 'morning', done: false })
  expect(card('evening', none, ['morning', 'evening'])).toBeNull()
})

const task = (id: string, status = 'todo') => ({ task: { id, status } })
const GROUPS = [
  { group: 'overdue' as const, items: [task('late')] },
  { group: 'today' as const, items: [task('nine'), task('ten', 'done')] },
  { group: 'week' as const, items: [task('friday'), task('saturday')] },
  { group: 'later' as const, items: [] },
  { group: 'none' as const, items: [task('some day'), task('dropped', 'cancelled')] },
]
const ids = (first: string[]) => tasksToChoose(GROUPS, first).map((item) => item.task.id)

it('offers today’s tasks, then overdue ones, then those without a date', () => {
  expect(ids([])).toEqual(['nine', 'ten', 'late', 'some day'])
})

it('puts chosen ones first in their own order, whatever their date', () => {
  expect(ids(['some day', 'saturday', 'gone', 'dropped'])).toEqual([
    'some day',
    'saturday',
    'nine',
    'ten',
    'late',
  ])
})

it('chooses up to three, in the order of choosing', () => {
  expect(toggleTop([], 'a')).toEqual(['a'])
  expect(toggleTop(['a', 'b'], 'c')).toEqual(['a', 'b', 'c'])
  expect(toggleTop(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
  expect(toggleTop(['a', 'b', 'c'], 'd')).toBeNull()
})
