import { describe, expect, it } from 'vitest'
import type { ReminderFacts, ReminderMoment } from './facts'
import { isReminderNeeded } from './plan'
import { afterQuiet } from './quiet'
import type { ReminderSlot } from './slots'
import { ALL, at, facts, habit, lines, NIGHT, only, plan, TODAY, task } from './testing'

const QUIET = only(['habits'], { quiet: NIGHT })
const of = (change: Partial<ReminderFacts>, moment: Partial<ReminderMoment> = {}) =>
  lines(plan({ settings: QUIET, ...change }, moment))
const YESTERDAY = '2026-12-22'

describe('when the quiet hours end', () => {
  const LAGOS = 'Africa/Lagos'
  const end = (iso: string, quiet = NIGHT, zone = LAGOS) =>
    afterQuiet(quiet, at(iso), zone).toISOString()

  it('is this morning or the next one', () => {
    expect(end('2026-12-23T21:00:00Z')).toBe('2026-12-24T06:00:00.000Z')
    expect(end('2026-12-24T05:59:00Z')).toBe('2026-12-24T06:00:00.000Z')
    expect(end('2026-12-24T06:00:00Z')).toBe('2026-12-24T06:00:00.000Z')
    expect(end('2026-12-23T20:59:00Z')).toBe('2026-12-23T20:59:00.000Z')
    expect(end('2026-12-23T12:00:00Z', { from: '12:00', to: '14:00' })).toBe(
      '2026-12-23T13:00:00.000Z',
    )
  })

  it('is by the clock when the clocks change', () => {
    const NEW_YORK = 'America/New_York'
    // Forward in the night to 8 March 2026, back in the night to 1 November.
    expect(end('2026-03-08T04:00:00Z', NIGHT, NEW_YORK)).toBe('2026-03-08T11:00:00.000Z')
    expect(end('2026-11-01T03:00:00Z', NIGHT, NEW_YORK)).toBe('2026-11-01T12:00:00.000Z')
    // 01:30 for the second time: the end that comes next is the second 01:45.
    const short = { from: '01:00', to: '01:45' }
    expect(end('2026-11-01T06:30:00Z', short, NEW_YORK)).toBe('2026-11-01T06:45:00.000Z')
  })
})

describe('quiet hours', () => {
  it('hold back a time the user set, once and without the follow-ups inside them', () => {
    const planned = plan({ settings: QUIET, habits: [habit()] })
    expect(lines(planned).slice(0, 2)).toEqual(['12-23T06:00 habit Pray', '12-24T06:00 habit Pray'])
    expect(planned[0]).toMatchObject({ kind: 'held', parts: [{ day: TODAY, time: '06:00' }] })
  })

  it('leave follow-ups after them, but not right after what was held back', () => {
    // 6:50, 7:05 and 7:35. The first comes at 7:00.
    expect(of({ habits: [habit({ times: ['06:50'] })] }).slice(0, 2)).toEqual([
      '12-23T06:00 habit Pray',
      '12-23T06:35 habit Pray',
    ])
  })

  it('gather several things into one', () => {
    const settings = only(['habits', 'tasks'], { quiet: NIGHT })
    const habits = [habit({ followUps: 0 }), habit({ id: 'run', name: 'Run', times: ['06:30'] })]
    const tasks = [task('Fly', TODAY, '05:45'), task('Land', TODAY, '07:00')]
    const planned = plan({ settings, habits, tasks })
    expect(lines(planned).slice(0, 3)).toEqual([
      '12-23T06:00 task Fly, habit Pray, habit Run',
      '12-23T06:00 task Land',
      '12-23T06:15 habit Run',
    ])
    expect(planned[0]?.kind).toBe('held')
  })

  it('bring the app’s own ones at that minute into the gathered one', () => {
    const settings = only(['habits', 'tasks', 'morning'], {
      quiet: NIGHT,
      morning: { time: '07:00' },
    })
    const tasks = [task('Fly', TODAY, '06:15'), task('Milk')]
    const change = { settings, tasks, habits: [habit({ followUps: 0 })] }
    expect(of(change)[0]).toBe('12-23T06:00 habit Pray, task Fly, morning Milk')
    // One thing held back stays by itself.
    expect(of({ ...change, tasks: [task('Milk')] }).slice(0, 2)).toEqual([
      '12-23T06:00 habit Pray',
      '12-23T06:00 morning Milk',
    ])
  })

  it('leave out what was done meanwhile', () => {
    const night = { now: at('2026-12-23T22:00:00Z') } // 23:00
    const habits = [habit({ times: ['22:30'], done: [TODAY] }), habit({ id: 'run', name: 'Run' })]
    expect(of({ habits }, night)[0]).toBe('12-24T06:00 habit Run')
  })

  it('bring last night’s habit in the morning, still for that day', () => {
    const early = { now: at('2026-12-23T05:30:00Z') } // 06:30
    const planned = plan({ settings: QUIET, habits: [habit({ times: ['22:30'] })] }, early)
    expect(planned[0]).toMatchObject({
      at: at('2026-12-23T06:00:00Z'),
      on: TODAY,
      parts: [{ type: 'habit', id: 'pray', day: YESTERDAY, time: '22:30' }],
    })
  })

  it('bring a follow-up in the morning when the first one came before them', () => {
    const planned = of(
      { habits: [habit({ times: ['21:50'] })] },
      { now: at('2026-12-23T21:30:00Z') },
    )
    expect(planned[0]).toBe('12-24T06:00 habit Pray 2026-12-23')
  })

  it('go by the user’s own day when that ends after midnight', () => {
    // 00:30 on the 24th is still the 23rd, and it can be ticked for the 23rd at 7:00.
    const planned = of({ habits: [habit({ times: ['00:30'] })], dayEndsAt: 180 })
    expect(planned.slice(0, 2)).toEqual([
      '12-23T06:00 habit Pray 2026-12-22',
      '12-24T06:00 habit Pray 2026-12-23',
    ])
  })

  it('name the habits that were open on the evening before', () => {
    const settings = only(['habits'], { quiet: NIGHT, habits: { time: '22:15' } })
    const read = (done: string[]) => habit({ id: 'read', name: 'Read', times: [], done })
    expect(of({ settings, habits: [read([])] })[0]).toBe('12-23T06:00 general Read 2026-12-22')
    expect(of({ settings, habits: [read([YESTERDAY])] })[0]).toBe(
      '12-24T06:00 general Read 2026-12-23',
    )
  })

  it('never ask for the check-in of a day that is over', () => {
    const settings = only(['evening'], { quiet: NIGHT, evening: { time: '22:30' } })
    expect(of({ settings })).toEqual([])
    // With quiet hours that end before the day does, it can still be answered.
    const short = { ...settings, quiet: { from: '22:00', to: '01:00' } }
    expect(of({ settings: short, dayEndsAt: 180 })[0]).toBe('12-24T00:00 evening')
  })

  it('make the morning one speak of the day it comes on', () => {
    const settings = only(['morning', 'deadlines'], { quiet: NIGHT, morning: { time: '23:00' } })
    const tasks = [task('Milk'), task('Bread', '2026-12-24')]
    const deadlines = [{ type: 'goal', id: 'Run', title: 'Run', day: '2026-12-25' } as const]
    expect(of({ settings, tasks, deadlines }).slice(0, 3)).toEqual([
      '12-23T06:00 morning Milk',
      '12-24T06:00 morning Bread 1 late, goal Run in 1',
      '12-25T06:00 morning 2 late, goal Run in 0',
    ])
  })

  it('bring the weekly review on the next day, while it can still be looked at', () => {
    const settings = only(['review'], { quiet: NIGHT, review: { time: '22:30' } })
    expect(of({ settings, firstUse: '2026-12-01' })).toEqual(['12-28T06:00 review 2026-12-27'])
  })

  it('hold a snooze that would end in them', () => {
    const slot: ReminderSlot = { type: 'habit', id: 'pray', day: TODAY, time: '21:50' }
    const moment = {
      now: at('2026-12-23T20:55:00Z'),
      snoozes: [{ slots: [slot], until: at('2026-12-23T21:05:00Z') }],
    }
    const habits = [habit({ times: ['21:50'] })]
    const planned = plan({ settings: QUIET, habits }, moment)
    expect(lines(planned)[0]).toBe('12-24T06:00 habit Pray 2026-12-23')
    expect(planned[0]?.kind).toBe('held')
    // The one on the screen went with the tap. The held one still counts as asked for.
    expect(
      isReminderNeeded(
        facts({ settings: QUIET, habits }),
        { ...moment, timeZone: 'Africa/Lagos' },
        [slot],
      ),
    ).toBe(false)
  })

  it('let nothing at all through, whatever is planned', () => {
    const everything = facts({
      settings: { ...ALL, quiet: { from: '19:00', to: '09:15' } },
      firstUse: '2026-12-01',
      dayEndsAt: 180,
      habits: ['06:00', '18:50', '00:30', '19:00', '09:14', '09:15'].map((time) =>
        habit({ id: time, name: time, times: [time] }),
      ),
      tasks: ['00:00', '08:59', '19:01'].map((time) => task(time, '2026-12-25', time)),
      deadlines: [{ type: 'goal', id: 'Run', title: 'Run', day: '2026-12-30' }],
    })
    const planned = plan(everything)
    expect(planned.length).toBeGreaterThan(20)
    for (const { time } of planned) expect('09:15' <= time && time < '19:00', time).toBe(true)
  })
})
