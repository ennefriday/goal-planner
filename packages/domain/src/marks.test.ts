import { describe, expect, it } from 'vitest'
import { countDone, marksOf } from './marks'
import type { HabitHistory, Schedule } from './schedule'

// 2026-12-21 is a Monday, 2026-12-23 a Wednesday.
const TODAY = '2026-12-23'
const habit = (schedule: Schedule, more: Partial<HabitHistory> = {}): HabitHistory => ({
  firstDay: '2026-12-18',
  versions: [{ ...schedule, startsOn: '2026-12-18', weekStart: 'monday' }],
  pauses: [],
  logs: [],
  ...more,
})
const marks = (history: HabitHistory, from = '2026-12-17', to = '2026-12-24') =>
  marksOf(history, from, to, TODAY).map(({ mark }) => mark)

describe('marksOf', () => {
  it('tells done, missed and still open apart, and leaves days outside its life empty', () => {
    const logs = [
      { day: '2026-12-18', done: true },
      { day: '2026-12-20', done: false },
    ]
    expect(marks(habit({ type: 'daily' }, { logs }))).toEqual([
      'none',
      'done',
      'missed',
      'missed',
      'missed',
      'missed',
      'open',
      'none',
    ])
  })

  it('a day off the schedule is free, unless the habit was done anyway', () => {
    const history = habit(
      { type: 'weekdays', weekdays: [1, 3] },
      { logs: [{ day: '2026-12-22', done: true }] },
    )
    expect(marks(history, '2026-12-19', TODAY)).toEqual(['free', 'free', 'missed', 'done', 'open'])
  })

  it('no single day of a weekly habit is missed', () => {
    const history = habit(
      { type: 'weekly', timesPerPeriod: 3 },
      { logs: [{ day: '2026-12-21', done: true }] },
    )
    expect(marks(history, '2026-12-20', TODAY)).toEqual(['free', 'done', 'free', 'free'])
  })

  it('shows pauses, and nothing after the last day', () => {
    const pauses = [{ startsOn: '2026-12-19', endsOn: '2026-12-20' }]
    const history = habit({ type: 'daily' }, { pauses, endedOn: '2026-12-21' })
    expect(marks(history, '2026-12-18', TODAY)).toEqual([
      'missed',
      'paused',
      'paused',
      'missed',
      'none',
      'none',
    ])
  })
})

describe('countDone', () => {
  it('counts a weekly habit that reached its target, and leaves out paused ones', () => {
    expect(
      countDone([
        { state: 'done', period: null },
        { state: 'open', period: null },
        { state: 'open', period: { done: 3, target: 3 } },
        { state: 'open', period: { done: 1, target: 3 } },
        { state: 'paused', period: null },
      ]),
    ).toEqual({ done: 2, total: 4 })
  })

  it('counts tasks too, also when there are no habits', () => {
    const tasks = [{ state: 'done' as const }, { state: 'open' as const }]
    expect(countDone([{ state: 'done', period: null }], tasks)).toEqual({ done: 2, total: 3 })
    expect(countDone([], tasks)).toEqual({ done: 1, total: 2 })
    expect(countDone([])).toEqual({ done: 0, total: 0 })
  })

  describe('with routines', () => {
    const habit = (habitId: string, state: 'open' | 'done' | 'skipped') => ({ habitId, state })
    const simple = (state: 'open' | 'done' | 'skipped') => ({ habitId: null, state })
    const none = { period: null }

    it('counts each thing once: habits as habits, simple steps together as one', () => {
      const habits = [
        { state: 'done' as const, period: null },
        { state: 'open' as const, period: null },
      ]
      const steps = [habit('a', 'done'), simple('done'), simple('open'), habit('b', 'open')]
      expect(countDone(habits, [], [{ steps, ...none }])).toEqual({ done: 1, total: 3 })
      const answered = [habit('a', 'done'), simple('done'), simple('skipped'), habit('b', 'open')]
      expect(countDone(habits, [], [{ steps: answered, ...none }])).toEqual({ done: 2, total: 3 })
    })

    it('a routine of habits alone adds nothing', () => {
      const steps = [habit('a', 'done')]
      expect(countDone([{ state: 'done', period: null }], [], [{ steps, ...none }])).toEqual({
        done: 1,
        total: 1,
      })
    })

    it('a routine that had its times this week asks for nothing more', () => {
      const period = { done: 3, target: 3 }
      expect(countDone([], [], [{ steps: [simple('open')], period }])).toEqual({
        done: 1,
        total: 1,
      })
    })
  })
})
