import { describe, expect, it } from 'vitest'
import type { ReminderFacts, ReminderMoment } from './facts'
import { isReminderNeeded, planReminders } from './plan'
import type { ReminderSlot } from './slots'
import { ALL, at, EARLY, facts, habit, lines, NIGHT, only, TODAY, task } from './testing'

const of = (change: Partial<ReminderFacts>, moment: Partial<ReminderMoment> = {}) =>
  planReminders(facts(change), { ...EARLY, ...moment })
const last = (change: Partial<ReminderFacts>, moment = {}) => lines(of(change, moment)).at(-1)
const HABITS = only(['habits'])
const PAUSED = '12-29T19:00 paused'

describe('after a week away', () => {
  it('one last notification says that the reminders are over', () => {
    const planned = of({ habits: [habit()], settings: HABITS })
    expect(planned.filter(({ parts }) => parts[0]?.type === 'paused')).toHaveLength(1)
    expect(lines(planned).at(-1)).toBe(PAUSED)
  })

  it('only if there would have been something after it', () => {
    expect(of({ settings: HABITS })).toEqual([])
    const tasks = [task('Call', TODAY, '15:00')]
    expect(last({ tasks, settings: only(['tasks']) })).toBe('12-23T14:00 task Call')
    const later = [task('Call', '2027-01-04', '15:00')]
    expect(last({ tasks: later, settings: only(['tasks']) })).toBe(PAUSED)
    const weekend = habit({ schedule: { type: 'weekdays', weekdays: [0] } })
    expect(last({ habits: [weekend], settings: HABITS })).toBe(PAUSED)
  })

  it('stands in for the app’s own ones at that minute, and nothing comes after it', () => {
    const habits = [
      habit({ id: 'read', name: 'Read', times: [] }),
      habit({ times: ['19:50', '20:00', '20:10'], followUps: 1 }),
    ]
    const planned = lines(of({ habits, settings: ALL }))
    expect(planned.slice(-3)).toEqual(['12-29T18:50 habit Pray', '12-29T19:00 habit Pray', PAUSED])
  })

  it('comes at the evening time, also with that one off, and never in the quiet hours', () => {
    const early = only(['habits'], { evening: { time: '17:30' } })
    expect(last({ habits: [habit()], settings: early })).toBe('12-29T16:30 paused')
    const late = only(['habits'], { evening: { time: '23:00' }, quiet: NIGHT })
    expect(last({ habits: [habit()], settings: late }, { now: at('2026-12-23T12:00:00Z') })).toBe(
      '12-30T06:00 paused',
    )
  })

  it('moves on each time, with the same number', () => {
    const change = { habits: [habit()], settings: HABITS }
    const first = of(change).at(-1)
    const next = of(change, { now: at('2026-12-24T04:30:00Z') }).at(-1)
    expect(next?.at).toEqual(at('2026-12-30T19:00:00Z'))
    expect(next?.id).toBe(first?.id)
  })

  it('leaves the screen as soon as the app is open', () => {
    const slot: ReminderSlot = { type: 'paused', day: TODAY, time: '20:00' }
    expect(isReminderNeeded(facts({ habits: [habit()] }), EARLY, [slot])).toBe(false)
  })

  it('comes sooner when there are too many to set', () => {
    const habits = Array.from({ length: 60 }, (_, n) => habit({ id: `h${n}`, times: ['06:00'] }))
    const planned = of({ habits, settings: HABITS })
    expect(planned).toHaveLength(250)
    // 180 a day, so it ends in the middle of the second.
    expect(lines(planned).at(-1)).toBe('12-24T19:00 paused')
  })
})

describe('the same facts', () => {
  const change: Partial<ReminderFacts> = {
    settings: { ...ALL, quiet: NIGHT },
    firstUse: '2026-12-01',
    lateTasks: 2,
    habits: [habit(), habit({ id: 'read', name: 'Read', times: [] })],
    tasks: [task('Fly', '2026-12-24', '05:00'), task('Milk'), task('Call', TODAY, '15:00')],
    deadlines: [{ type: 'goal', id: 'Run', title: 'Run', day: '2026-12-30' }],
  }

  it('always give the same plan', () => {
    expect(of(structuredClone(change))).toEqual(of(change))
  })

  it('give what is still ahead the same numbers an hour later', () => {
    const before = new Map(of(change).map(({ id, at }) => [id, +at]))
    const later = of(change, { now: at('2026-12-23T06:30:00Z') })
    expect(later.length).toBeGreaterThan(20)
    for (const { id, at } of later) expect(before.get(id)).toBe(+at)
  })

  it('never give two the same number', () => {
    const ids = of(change).map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
