import { describe, expect, it } from 'vitest'
import type { ReminderFacts, ReminderRoutine } from './facts'
import { type Touched, whatStopped } from './stopped'
import { EARLY, facts, habit, TODAY, task } from './testing'

const stopped = (change: Partial<ReminderFacts>, ...touched: Touched[]) =>
  whatStopped(facts(change), EARLY, touched)
const routine = (change: Partial<ReminderRoutine> = {}): ReminderRoutine => ({
  id: 'rise',
  name: 'Rise',
  time: '06:00',
  habitIds: ['pray'],
  hasSimpleSteps: false,
  history: habit().history,
  ...change,
})
const pray: Touched = { type: 'habit', id: 'pray', day: TODAY }
const over = (type: string, id?: string, day?: string) => ({
  type,
  ...(id && { id }),
  ...(day && { day }),
})

describe('a habit', () => {
  it('ticked for a day is over on that day', () => {
    expect(stopped({ habits: [habit({ done: [TODAY] })] }, pray)).toEqual([pray])
  })

  it('unticked is not', () => {
    expect(stopped({ habits: [habit()] }, pray)).toEqual([])
  })

  it('three times a week, had its three: nothing more this week, and next week goes on', () => {
    const schedule = { type: 'weekly', timesPerPeriod: 3 } as const
    const done = ['2026-12-21', '2026-12-22', TODAY]
    expect(stopped({ habits: [habit({ schedule, done })] }, pray).map(({ day }) => day)).toEqual([
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ])
    expect(stopped({ habits: [habit({ schedule, done: [TODAY] })] }, pray)).toEqual([pray])
  })

  it('without a time ends the reminder for those only once it was the last one open', () => {
    const read = habit({ id: 'read', times: [] })
    const done = habit({ times: [], done: [TODAY] })
    expect(stopped({ habits: [done, read] }, pray)).toEqual([pray])
    expect(stopped({ habits: [done] }, pray)).toEqual([pray, over('general', undefined, TODAY)])
  })

  it('ends the routine it was the last open step of', () => {
    const history = { ...habit().history, logs: [{ day: TODAY, done: true }] }
    const habits = [habit({ done: [TODAY] })]
    expect(stopped({ habits, routines: [routine({ history })] }, pray)).toEqual([
      pray,
      over('routine', 'rise', TODAY),
    ])
    expect(stopped({ habits, routines: [routine()] }, pray)).toEqual([pray])
  })

  it('deleted, ended or archived is over for good', () => {
    const read = habit({ id: 'read', times: [] })
    expect(stopped({ habits: [read] }, { type: 'habit', id: 'pray' })).toEqual([
      over('habit', 'pray'),
    ])
  })

  it('paused is over while the pause lasts', () => {
    const pauses = [{ startsOn: TODAY, endsOn: '2026-12-25' }]
    const days = [TODAY, '2026-12-24', '2026-12-25']
    expect(stopped({ habits: [habit({ pauses })] }, { type: 'habit', id: 'pray' })).toEqual(
      days.map((day) => over('habit', 'pray', day)),
    )
  })

  it('changed in another way says nothing', () => {
    expect(stopped({ habits: [habit({ name: 'Rise' })] }, { type: 'habit', id: 'pray' })).toEqual(
      [],
    )
  })
})

it('a finished routine is over on that day, and a deleted one for good', () => {
  const history = { ...habit().history, logs: [{ day: TODAY, done: true }] }
  const finished = { habits: [habit()], routines: [routine({ history })] }
  const rise: Touched = { type: 'routine', id: 'rise', day: TODAY }
  expect(stopped(finished, rise)).toEqual([rise])
  expect(stopped({ habits: [habit()] }, { type: 'routine', id: 'rise' })).toEqual([
    over('routine', 'rise'),
  ])
})

it('a task that no longer reminds is over, also one whose reminder was switched off', () => {
  const call: Touched = { type: 'task', id: 'Call' }
  expect(stopped({}, call)).toEqual([call])
  expect(stopped({ tasks: [task('Call', TODAY, '15:00', { remind: 'off' })] }, call)).toEqual([
    call,
  ])
  expect(stopped({ tasks: [task('Call', TODAY, '15:00')] }, call)).toEqual([])
})

it('the morning is over once nothing is due that day', () => {
  const morning: Touched = { type: 'morning', day: TODAY }
  expect(stopped({}, morning)).toEqual([morning])
  expect(stopped({ tasks: [task('Milk')] }, morning)).toEqual([])
})

it('the evening is over with its check-in', () => {
  const evening: Touched = { type: 'evening', day: TODAY }
  expect(stopped({ checkIns: [TODAY] }, evening)).toEqual([evening])
  expect(stopped({}, evening)).toEqual([])
})

it('a goal or milestone that doesn’t run any more is over', () => {
  const goal: Touched = { type: 'goal', id: 'Run' }
  const milestone: Touched = { type: 'milestone', id: 'Run' }
  const deadlines = [{ type: 'goal' as const, id: 'Run', title: 'Run', day: '2026-12-30' }]
  expect(stopped({ deadlines }, goal, milestone)).toEqual([milestone])
})

it('says each thing once', () => {
  expect(stopped({ habits: [habit({ done: [TODAY] })] }, pray, pray)).toEqual([pray])
})
