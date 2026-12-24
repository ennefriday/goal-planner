import { describe, expect, it } from 'vitest'
import type { Deadline, ReminderFacts } from './facts'
import { isReminderNeeded } from './plan'
import type { ReminderSlot } from './slots'
import { ALL, at, EARLY, facts, habit, lines, only, plan, TODAY, task } from './testing'

const deadline = (title: string, day: string, type: Deadline['type'] = 'goal'): Deadline => ({
  type,
  id: title,
  title,
  day,
})
const of = (change: Partial<ReminderFacts>, moment = {}) => lines(plan(change, moment))

describe('the morning one', () => {
  const MORNING = only(['morning'])

  it('names what is due that day without a time, and counts what is late', () => {
    const tasks = [task('Milk'), task('Bread'), task('Call', TODAY, '15:00')]
    const planned = of({ tasks, lateTasks: 2, settings: MORNING })
    expect(planned[0]).toBe('12-23T07:00 morning Milk+Bread 2 late')
    // What is late doesn't bring it back every day.
    expect(planned).toHaveLength(1)
  })

  it('knows what will be late on each day ahead', () => {
    const tasks = [
      task('Old', '2026-12-22'),
      task('Milk', '2026-12-25'),
      task('Bread', '2026-12-26'),
    ]
    expect(of({ tasks, settings: MORNING })).toEqual([
      '12-25T07:00 morning Milk 1 late',
      '12-26T07:00 morning Bread 2 late',
    ])
  })

  it('leaves out a task that has a reminder of its own, or none by choice', () => {
    const tasks = [
      task('Milk'),
      { ...task('Quiet'), remind: 'off' as const },
      { ...task('Own'), remind: 'chosen' as const, reminderAt: '2026-12-23T15:00:00Z' },
    ]
    expect(of({ tasks, settings: MORNING })).toEqual(['12-23T07:00 morning Milk'])
  })

  it('says nothing when there is nothing to say', () => {
    expect(of({ settings: MORNING })).toEqual([])
    expect(of({ tasks: [task('Call', TODAY, '15:00')], settings: MORNING })).toEqual([])
    expect(of({ lateTasks: 4, settings: MORNING })).toEqual([])
  })

  it('follows the clock, and the day when it ends after midnight', () => {
    const settings = only(['morning'], { morning: { time: '06:30' } })
    const night = { now: at('2026-12-24T00:30:00Z') } // 01:30 on the 24th
    const tasks = [task('Milk'), task('Bread', '2026-12-24')]
    const planned = of({ tasks, settings, dayEndsAt: 180 }, night)
    expect(planned[0]).toBe('12-24T05:30 morning Bread 1 late')
  })

  it('goes from the screen when its day is over, or when all of it is done', () => {
    const slot: ReminderSlot = { type: 'morning', day: TODAY, time: '08:00' }
    const needed = (change: Partial<ReminderFacts>, now = '2026-12-23T12:00:00Z') =>
      isReminderNeeded(facts(change), { ...EARLY, now: at(now) }, [slot])
    expect(needed({ tasks: [task('Milk')] })).toBe(true)
    expect(needed({})).toBe(false)
    expect(needed({ tasks: [task('Milk')] }, '2026-12-24T06:00:00Z')).toBe(false)
  })
})

describe('deadlines', () => {
  it('come 7 days and 1 day before a goal and on the day, for a milestone without the week', () => {
    const deadlines = [
      deadline('Run', '2026-12-30'),
      deadline('Paint', '2026-12-24'),
      deadline('Exam', '2026-12-24', 'milestone'),
      deadline('Paper', '2026-12-30', 'milestone'),
      deadline('Missed', '2026-12-20'),
    ]
    expect(of({ deadlines, settings: only(['deadlines']) })).toEqual([
      '12-23T07:00 goal Run in 7, goal Paint in 1, milestone Exam in 1',
      '12-24T07:00 goal Paint in 0, milestone Exam in 0',
      '12-29T07:00 goal Run in 1, milestone Paper in 1',
    ])
  })

  it('join the morning one, or come alone at its time when that is off or empty', () => {
    const deadlines = [deadline('Run', '2026-12-24')]
    const tasks = [task('Milk')]
    const both = only(['morning', 'deadlines'], { morning: { time: '07:30' } })
    expect(of({ deadlines, tasks, settings: both })[0]).toBe(
      '12-23T06:30 morning Milk, goal Run in 1',
    )
    expect(of({ deadlines, settings: both })[0]).toBe('12-23T06:30 goal Run in 1')
    const alone = only(['deadlines'], { morning: { time: '07:30' } })
    expect(of({ deadlines, tasks, settings: alone })[0]).toBe('12-23T06:30 goal Run in 1')
    expect(of({ deadlines, tasks, settings: only(['morning']) })[0]).toBe(
      '12-23T07:00 morning Milk',
    )
  })

  it('leave the screen with their day, or once reached or moved', () => {
    const slot: ReminderSlot = { type: 'goal', id: 'Run', day: TODAY, time: '08:00' }
    const needed = (day: string | null, now = '2026-12-23T12:00:00Z') =>
      isReminderNeeded(
        facts({ deadlines: day ? [deadline('Run', day)] : [] }),
        { ...EARLY, now: at(now) },
        [slot],
      )
    expect(needed('2026-12-24')).toBe(true)
    expect(needed('2026-12-24', '2026-12-24T12:00:00Z')).toBe(false)
    expect(needed('2027-01-24')).toBe(false)
    expect(needed(null)).toBe(false)
  })
})

describe('the evening', () => {
  const read = habit({ id: 'read', name: 'Read', times: [] })

  it('asks for the check-in, unless that day has one', () => {
    const planned = of({ settings: only(['evening']), checkIns: [TODAY] })
    expect(planned.slice(0, 2)).toEqual(['12-24T19:00 evening', '12-25T19:00 evening'])
  })

  it('is one with the open habits at the same minute, and two when the times differ', () => {
    expect(of({ habits: [read], settings: only(['habits', 'evening']) })[0]).toBe(
      '12-23T19:00 general Read, evening',
    )
    const later = only(['habits', 'evening'], { evening: { time: '21:00' } })
    expect(of({ habits: [read], settings: later }).slice(0, 2)).toEqual([
      '12-23T19:00 general Read',
      '12-23T20:00 evening',
    ])
    const done = of({ habits: [read], checkIns: [TODAY], settings: only(['habits', 'evening']) })
    expect(done[0]).toBe('12-23T19:00 general Read')
  })

  it('keeps a habit with a set time apart, because that one has its own Done', () => {
    const habits = [read, habit({ times: ['20:00'], followUps: 0 })]
    expect(of({ habits, settings: only(['habits', 'evening']) }).slice(0, 2)).toEqual([
      '12-23T19:00 habit Pray',
      '12-23T19:00 general Read, evening',
    ])
  })

  it('belongs to the day before when it comes after midnight, before the day ends', () => {
    const settings = only(['evening'], { evening: { time: '00:30' } })
    const [first] = plan({ settings, dayEndsAt: 180 })
    expect(first).toMatchObject({
      at: at('2026-12-23T23:30:00Z'),
      on: TODAY,
      date: '2026-12-24',
      time: '00:30',
      parts: [{ type: 'evening', day: TODAY }],
    })
    expect(plan({ settings, dayEndsAt: 180, checkIns: [TODAY] })[0]?.on).toBe('2026-12-24')
  })

  it('leaves the screen once it is answered, or when its day is over', () => {
    const slot: ReminderSlot = { type: 'evening', day: TODAY, time: '20:00' }
    const needed = (checkIns: string[], now: string) =>
      isReminderNeeded(facts({ checkIns }), { ...EARLY, now: at(now) }, [slot])
    expect(needed([], '2026-12-23T20:00:00Z')).toBe(true)
    expect(needed([TODAY], '2026-12-23T20:00:00Z')).toBe(false)
    expect(needed([], '2026-12-24T06:00:00Z')).toBe(false)
  })

  it('stays on the screen while one of the two is still open', () => {
    const slots: ReminderSlot[] = [
      { type: 'general', day: TODAY, time: '20:00' },
      { type: 'evening', day: TODAY, time: '20:00' },
    ]
    const moment = { ...EARLY, now: at('2026-12-23T20:00:00Z') }
    const done = habit({ id: 'read', times: [], done: [TODAY] })
    expect(isReminderNeeded(facts({ habits: [read], checkIns: [TODAY] }), moment, slots)).toBe(true)
    expect(isReminderNeeded(facts({ habits: [done], checkIns: [TODAY] }), moment, slots)).toBe(
      false,
    )
  })
})

describe('the weekly review', () => {
  const REVIEW = only(['review'])
  const firstUse = '2026-12-01'

  it('comes on the last day of the week', () => {
    expect(of({ settings: REVIEW, firstUse })).toEqual(['12-27T17:00 review'])
    expect(of({ settings: REVIEW, firstUse, weekStart: 'sunday' })).toEqual(['12-26T17:00 review'])
  })

  it('comes at the chosen time, also before the card is on Today', () => {
    const settings = only(['review'], { review: { time: '09:00' } })
    expect(of({ settings, firstUse })).toEqual(['12-27T08:00 review'])
  })

  it('does not come to someone who has just begun, or who has looked already', () => {
    expect(of({ settings: REVIEW })).toEqual([])
    expect(of({ settings: REVIEW, firstUse: '2026-12-26' })).toEqual([])
    expect(of({ settings: REVIEW, firstUse: '2026-12-25' })).toHaveLength(1)
    expect(of({ settings: REVIEW, firstUse }, { reviewed: '2026-12-21' })).toEqual([])
    expect(of({ settings: REVIEW, firstUse }, { reviewed: '2026-12-14' })).toHaveLength(1)
  })

  it('stays on the screen for as long as the week can be looked at', () => {
    const slot: ReminderSlot = { type: 'review', day: '2026-12-27', time: '18:00' }
    const needed = (now: string) =>
      isReminderNeeded(facts({ firstUse }), { ...EARLY, now: at(now) }, [slot])
    expect(needed('2026-12-27T17:05:00Z')).toBe(true)
    expect(needed('2026-12-29T12:00:00Z')).toBe(true)
    expect(needed('2026-12-30T12:00:00Z')).toBe(false)
  })
})

describe('things of the app itself at the same minute', () => {
  it('come as one, whatever they are', () => {
    const time = { time: '20:00' }
    const settings = {
      ...ALL,
      morning: { enabled: true, ...time },
      review: { enabled: true, ...time },
    }
    const planned = of({
      settings,
      firstUse: '2026-12-01',
      habits: [habit({ id: 'read', name: 'Read', times: [] })],
      tasks: [task('Milk', '2026-12-27'), task('Call', '2026-12-27', '20:00')],
      deadlines: [deadline('Run', '2026-12-28')],
    })
    expect(planned.filter((line) => line.startsWith('12-27'))).toEqual([
      '12-27T19:00 task Call',
      '12-27T19:00 general Read, morning Milk, goal Run in 1, evening, review',
    ])
  })

  it('snooze and come back together', () => {
    const slots: ReminderSlot[] = [
      { type: 'general', day: TODAY, time: '20:00' },
      { type: 'evening', day: TODAY, time: '20:00' },
    ]
    const moment = {
      now: at('2026-12-23T19:01:00Z'),
      snoozes: [{ slots, until: at('2026-12-23T19:11:00Z') }],
    }
    const habits = [habit({ id: 'read', name: 'Read', times: [] })]
    expect(of({ habits }, moment)[0]).toBe('12-23T19:11 general Read, evening')
    expect(of({ habits, checkIns: [TODAY] }, moment)[0]).toBe('12-23T19:11 general Read')
  })
})
