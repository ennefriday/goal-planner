import { describe, expect, it } from 'vitest'
import { partOfDay } from './check-in'
import {
  dayBeginsAt,
  deadlineNewsDay,
  deadlineNewsWords,
  isNewNews,
  newsSinceDay,
  reviewNewsAt,
} from './news'

it('goes back 30 days, today included', () => {
  expect(newsSinceDay('2026-12-30')).toBe('2026-12-01')
})

describe('a deadline', () => {
  const on = (today: string, type: 'goal' | 'milestone' = 'goal', since = '2026-11-01') =>
    deadlineNewsDay(type, '2026-12-20', today, since)

  it('is not news before its first moment', () => {
    expect(on('2026-12-12')).toBeNull()
    expect(on('2026-12-18', 'milestone')).toBeNull()
  })

  it('shows only its latest moment', () => {
    expect(on('2026-12-13')).toBe('2026-12-13')
    expect(on('2026-12-18')).toBe('2026-12-13')
    expect(on('2026-12-19')).toBe('2026-12-19')
    expect(on('2026-12-20')).toBe('2026-12-20')
    expect(on('2026-12-21')).toBe('2026-12-21')
    expect(on('2026-12-28')).toBe('2026-12-21')
    expect(on('2026-12-19', 'milestone')).toBe('2026-12-19')
  })

  it('has no moment before the item was made', () => {
    // Made with three days to go: "in 7 days" never happened.
    expect(on('2026-12-17', 'goal', '2026-12-17')).toBeNull()
    expect(on('2026-12-19', 'goal', '2026-12-17')).toBe('2026-12-19')
    // Made after its date.
    expect(on('2026-12-30', 'goal', '2026-12-28')).toBeNull()
  })
})

describe('a day begins', () => {
  it('at midnight, or when the day before ends', () => {
    expect(dayBeginsAt('2026-12-24', 0, 'Africa/Lagos').toISOString()).toBe(
      '2026-12-23T23:00:00.000Z',
    )
    expect(dayBeginsAt('2026-12-24', 180, 'Africa/Lagos').toISOString()).toBe(
      '2026-12-24T02:00:00.000Z',
    )
  })

  it('by the clock of the place', () => {
    expect(dayBeginsAt('2026-12-24', 0, 'Asia/Tokyo').toISOString()).toBe(
      '2026-12-23T15:00:00.000Z',
    )
    expect(dayBeginsAt('2026-12-24', 0, 'America/Los_Angeles').toISOString()).toBe(
      '2026-12-24T08:00:00.000Z',
    )
  })
})

it('offers the week in its evening', () => {
  const at = reviewNewsAt('2026-12-27', 'Africa/Lagos')
  expect(partOfDay('2026-12-27', at, 'Africa/Lagos')).toBe('evening')
  expect(partOfDay('2026-12-27', new Date(at.getTime() - 1), 'Africa/Lagos')).toBe('midday')
})

describe('new', () => {
  const morning = dayBeginsAt('2026-12-24', 180, 'Africa/Lagos').toISOString()
  const item = { at: morning, day: '2026-12-24' }

  it('is what came after the list was opened', () => {
    // Opened the evening before, and after midnight but before the day ended.
    expect(isNewNews(item, '2026-12-23T20:00:00Z', '2026-12-24')).toBe(true)
    expect(isNewNews(item, '2026-12-24T01:59:00+00:00', '2026-12-24')).toBe(true)
    expect(isNewNews(item, morning.replace('.000Z', '+00:00'), '2026-12-24')).toBe(false)
    expect(isNewNews(item, '2026-12-24T09:00:00Z', '2026-12-24')).toBe(false)
  })

  it('is today and yesterday for someone who never opened it', () => {
    expect(isNewNews(item, null, '2026-12-24')).toBe(true)
    expect(isNewNews(item, null, '2026-12-25')).toBe(true)
    expect(isNewNews(item, null, '2026-12-26')).toBe(false)
  })
})

it('says when something is due', () => {
  const words = (due: string) => deadlineNewsWords('goal', due, '2026-12-24', 'en-GB')
  expect(words('2026-12-24')).toBe('Goal due today')
  expect(words('2026-12-25')).toBe('Goal due tomorrow')
  expect(words('2026-12-30')).toBe('Goal due in 6 days')
  expect(words('2026-12-22')).toBe('Goal was due 22 Dec')
})
