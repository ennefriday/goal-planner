import { describe, expect, it } from 'vitest'
import {
  isReminderNeeded,
  planReminders,
  type ReminderFacts,
  type ReminderHabit,
  type ReminderMoment,
  type ReminderRoutine,
} from './reminders'
import type { Schedule } from './schedule'

// 2026-12-23 is a Wednesday.
const TODAY = '2026-12-23'
const at = (iso: string) => new Date(iso)
/** 05:30 in Lagos, one hour ahead of UTC. */
const EARLY: ReminderMoment = {
  now: at('2026-12-23T04:30:00Z'),
  timeZone: 'Africa/Lagos',
  snoozes: [],
}

type HabitOptions = {
  id?: string
  name?: string
  schedule?: Schedule
  startsOn?: string
  times?: string[]
  followUps?: number | null
  done?: string[]
  pauses?: { startsOn: string; endsOn: string | null }[]
  endedOn?: string
}

const habit = ({
  id = 'pray',
  name = 'Pray',
  schedule = { type: 'daily' },
  startsOn = '2026-01-01',
  times = ['06:00'],
  followUps = null,
  done = [],
  pauses = [],
  endedOn,
}: HabitOptions = {}): ReminderHabit => ({
  id,
  name,
  times: times.map((time) => ({ time, followUps })),
  history: {
    firstDay: startsOn,
    versions: [{ ...schedule, startsOn, weekStart: 'monday' }],
    pauses,
    endedOn,
    logs: done.map((day) => ({ day, done: true })),
  },
})

const facts = (habits: ReminderHabit[], change: Partial<ReminderFacts> = {}): ReminderFacts => ({
  habits,
  routines: [],
  settings: { enabled: true, generalTime: '20:00', followUps: 2 },
  dayEndsAt: 0,
  ...change,
})

const plan = (habits: ReminderHabit[], moment = EARLY, change: Partial<ReminderFacts> = {}) =>
  planReminders(facts(habits, change), moment)
/** The reminders of one day, as times in UTC. */
const on = (reminders: ReturnType<typeof plan>, day = TODAY) =>
  reminders.filter((each) => each.day === day).map((each) => each.at.toISOString().slice(11, 16))
const days = (reminders: ReturnType<typeof plan>) => [...new Set(reminders.map((r) => r.day))]

describe('a habit with a set time', () => {
  it('reminds at the time, then after 15 and 45 minutes', () => {
    const today = plan([habit()]).filter((each) => each.day === TODAY)
    expect(today).toMatchObject([
      { at: at('2026-12-23T05:00:00Z'), kind: 'first', habitId: 'pray', time: '06:00' },
      { at: at('2026-12-23T05:15:00Z'), kind: 'follow_up', habitId: 'pray', time: '06:00' },
      { at: at('2026-12-23T05:45:00Z'), kind: 'follow_up', habitId: 'pray', time: '06:00' },
    ])
    expect(today[0]?.names).toEqual(['Pray'])
  })

  it.each([
    [0, 1],
    [1, 2],
    [2, 3],
    [10, 3],
  ])('its own number of follow-ups wins over the general one: %i', (followUps, count) => {
    const change = { settings: { enabled: true, generalTime: '20:00', followUps: 1 } }
    expect(on(plan([habit({ followUps })], EARLY, change))).toHaveLength(count)
    expect(on(plan([habit()], EARLY, change))).toHaveLength(2)
  })

  it('covers seven days, nearest first', () => {
    const all = plan([habit({ followUps: 0 })])
    expect(days(all)).toHaveLength(7)
    expect(all.at(-1)?.at).toEqual(at('2026-12-29T05:00:00Z'))
    expect(all.map((r) => +r.at)).toEqual(all.map((r) => +r.at).toSorted((a, b) => a - b))
  })

  it('leaves out what has passed, and keeps the follow-ups still ahead', () => {
    expect(on(plan([habit()], { ...EARLY, now: at('2026-12-23T05:15:00Z') }))).toEqual(['05:45'])
  })

  it('stops a follow-up where the next set time or the next day begins', () => {
    const close = habit({ times: ['06:20', '06:00'] })
    expect(on(plan([close]))).toEqual(['05:00', '05:15', '05:20', '05:35', '06:05'])
    expect(on(plan([habit({ times: ['23:30'] })]))).toEqual(['22:30', '22:45'])
  })

  it('reminds once when two devices each added the same time', () => {
    expect(on(plan([habit({ times: ['06:00', '06:00'], followUps: 0 })]))).toEqual(['05:00'])
  })

  it('gives two habits at the same time their own reminder', () => {
    const both = plan([habit({ followUps: 0 }), habit({ id: 'read', name: 'Read', followUps: 0 })])
    const today = both.filter((each) => each.day === TODAY)
    expect(today.map((each) => each.habitId)).toEqual(['pray', 'read'])
    expect(new Set(today.map((each) => each.id)).size).toBe(2)
  })
})

describe('when nothing is sent', () => {
  it('today, once the habit is done', () => {
    expect(days(plan([habit({ done: [TODAY] })]))[0]).toBe('2026-12-24')
  })

  it('while paused, and again from the day after', () => {
    const paused = habit({ pauses: [{ startsOn: TODAY, endsOn: '2026-12-25' }] })
    expect(days(plan([paused]))[0]).toBe('2026-12-26')
    expect(plan([habit({ pauses: [{ startsOn: TODAY, endsOn: null }] })])).toEqual([])
  })

  it('after the last day of an ended habit', () => {
    expect(plan([habit({ endedOn: '2026-12-22' })])).toEqual([])
  })

  it('before the habit starts', () => {
    expect(days(plan([habit({ startsOn: '2026-12-25' })]))[0]).toBe('2026-12-25')
  })

  it('on days it is not scheduled', () => {
    const weekend = habit({ schedule: { type: 'weekdays', weekdays: [0, 6] } })
    expect(days(plan([weekend]))).toEqual(['2026-12-26', '2026-12-27'])
    const third = habit({ schedule: { type: 'every_n_days', everyNDays: 3 }, startsOn: TODAY })
    expect(days(plan([third]))).toEqual([TODAY, '2026-12-26', '2026-12-29'])
  })

  it('while reminders are switched off', () => {
    const settings = { enabled: false, generalTime: '20:00', followUps: 2 }
    expect(plan([habit(), habit({ times: [] })], EARLY, { settings })).toEqual([])
  })
})

describe('weekly and monthly habits', () => {
  const weekly = { type: 'weekly', timesPerPeriod: 2 } as const

  it('stop for the week once the target is met, and start again the next', () => {
    const met = habit({ schedule: weekly, done: ['2026-12-21', '2026-12-22'] })
    expect(days(plan([met]))).toEqual(['2026-12-28', '2026-12-29'])
  })

  it('go on while the target is not met, but not on a day that is done', () => {
    const one = habit({ schedule: weekly, done: [TODAY] })
    expect(days(plan([one]))[0]).toBe('2026-12-24')
  })

  it('stop for the month', () => {
    const monthly = habit({
      schedule: { type: 'monthly', timesPerPeriod: 1 },
      done: ['2026-12-02'],
    })
    expect(plan([monthly])).toEqual([])
    expect(days(plan([monthly], { ...EARLY, now: at('2026-12-30T12:00:00Z') }))[0]).toBe(
      '2027-01-01',
    )
  })
})

describe('the general reminder', () => {
  const quiet = (name: string, change: HabitOptions = {}) =>
    habit({ id: name, name, times: [], ...change })

  it('is sent once a day, naming only what is open', () => {
    const all = plan([quiet('Read'), quiet('Walk', { done: [TODAY] }), quiet('Stretch'), habit()])
    const general = all.filter((each) => each.kind === 'general')
    expect(general).toHaveLength(7)
    expect(general[0]).toMatchObject({
      at: at('2026-12-23T19:00:00Z'),
      habitId: null,
      names: ['Read', 'Stretch'],
      day: TODAY,
      time: '20:00',
    })
    expect(general[1]?.names).toEqual(['Read', 'Walk', 'Stretch'])
  })

  it('is not sent when nothing is open, or when every habit has a time', () => {
    expect(days(plan([quiet('Read', { done: [TODAY] })]))[0]).toBe('2026-12-24')
    expect(plan([habit()]).every((each) => each.kind !== 'general')).toBe(true)
  })
})

describe('clocks and places', () => {
  const NEW_YORK = 'America/New_York'
  const once = (time: string) => [habit({ times: [time], followUps: 0 })]

  it('keeps the clock time when the clocks change', () => {
    const moment = { now: at('2026-03-07T12:00:00Z'), timeZone: NEW_YORK, snoozes: [] }
    const all = plan(once('06:00'), moment)
    expect([on(all, '2026-03-08'), on(all, '2026-03-09')]).toEqual([['10:00'], ['10:00']])
    // 02:30 is skipped that night, so it comes at 03:30.
    expect(on(plan(once('02:30'), moment), '2026-03-08')).toEqual(['07:30'])
  })

  it('reminds once when the clock shows the time twice, with follow-ups by real minutes', () => {
    const moment = { now: at('2026-10-31T12:00:00Z'), timeZone: NEW_YORK, snoozes: [] }
    const all = plan([habit({ times: ['01:30'] })], moment)
    expect(on(all, '2026-11-01')).toEqual(['05:30', '05:45', '06:15'])
  })

  it('follows the user to another time zone', () => {
    const moved = { ...EARLY, timeZone: NEW_YORK }
    // It is still 22 December there.
    expect(plan(once('06:00'), moved)[0]).toMatchObject({
      day: TODAY,
      at: at('2026-12-23T11:00:00Z'),
    })
    expect(plan(once('23:45'), moved)[0]).toMatchObject({
      day: '2026-12-22',
      at: at('2026-12-23T04:45:00Z'),
    })
  })

  it('counts a time after midnight for the day before, until the day ends', () => {
    const late = plan(once('00:30'), EARLY, { dayEndsAt: 180 })
    expect(late[0]).toMatchObject({ day: TODAY, at: at('2026-12-23T23:30:00Z') })
    // 01:10 on the 24th is still the 23rd, so follow-ups go on, but not past 03:00.
    const night = { ...EARLY, now: at('2026-12-24T00:10:00Z') }
    const all = plan([habit({ times: ['02:30'] })], night, { dayEndsAt: 180 })
    expect(on(all, TODAY)).toEqual(['01:30', '01:45'])
  })
})

describe('snoozing', () => {
  const slot = { habitId: 'pray', day: TODAY, time: '06:00' }
  const snoozed = {
    ...EARLY,
    now: at('2026-12-23T05:02:00Z'),
    snoozes: [{ ...slot, until: at('2026-12-23T05:12:00Z') }],
  }

  it('replaces the follow-ups of that time only', () => {
    const all = plan([habit({ times: ['06:00', '12:00'] })], snoozed)
    expect(on(all)).toEqual(['05:12', '11:00', '11:15', '11:45'])
    expect(all[0]).toMatchObject({ ...slot, kind: 'snooze' })
  })

  it('does not bring follow-ups back once it has come', () => {
    expect(on(plan([habit()], { ...snoozed, now: at('2026-12-23T05:13:00Z') }))).toEqual([])
  })

  it('is dropped when the habit is done, or gone', () => {
    expect(on(plan([habit({ done: [TODAY] })], snoozed))).toEqual([])
    expect(plan([], snoozed)).toEqual([])
  })

  it('still comes when it falls after the end of the day', () => {
    const moment = {
      ...EARLY,
      now: at('2026-12-23T23:01:00Z'), // 00:01 on the 24th
      snoozes: [{ ...slot, time: '23:50', until: at('2026-12-23T23:05:00Z') }],
    }
    expect(on(plan([habit({ times: ['23:50'] })], moment))).toEqual(['23:05'])
  })

  it('works for the general reminder', () => {
    const moment = {
      ...EARLY,
      now: at('2026-12-23T19:01:00Z'),
      snoozes: [{ habitId: null, day: TODAY, time: '20:00', until: at('2026-12-23T19:11:00Z') }],
    }
    expect(plan([habit({ times: [] })], moment)[0]).toMatchObject({
      kind: 'snooze',
      habitId: null,
      names: ['Pray'],
    })
    expect(on(plan([habit({ times: [], done: [TODAY] })], moment))).toEqual([])
  })
})

describe('ids', () => {
  const many = Array.from({ length: 40 }, (_, index) =>
    habit({ id: `habit-${index}`, times: ['06:00', '18:00'] }),
  )

  it('are the same for the same reminder, whatever else is planned', () => {
    const alone = plan([habit()])
    expect(plan([habit()])).toEqual(alone)
    const later = plan([habit({ id: 'read' }), habit()], {
      ...EARLY,
      now: at('2026-12-23T05:01:00Z'),
    })
    const ids = later.filter((each) => each.habitId === 'pray').map((each) => each.id)
    expect(alone.map((each) => each.id)).toEqual(expect.arrayContaining(ids.slice(0, 18)))
  })

  it('fit in 32 bits and never repeat, with at most 250 kept, nearest first', () => {
    const all = plan(many)
    const ids = all.map((each) => each.id)
    expect(all).toHaveLength(250)
    expect(new Set(ids).size).toBe(250)
    expect(ids.every((id) => Number.isInteger(id) && id > 0 && id <= 0x7fffffff)).toBe(true)
    // 40 habits with 6 reminders each fill today, so nothing of today is lost.
    expect(all.filter((each) => each.day === TODAY)).toHaveLength(240)
  })
})

describe('is a reminder on screen still needed?', () => {
  const slot = { habitId: 'pray', day: TODAY, time: '06:00' }
  const needed = (
    habits: ReminderHabit[],
    which = slot as Parameters<typeof isReminderNeeded>[2],
  ) => isReminderNeeded(facts(habits), { ...EARLY, now: at('2026-12-23T12:00:00Z') }, which)

  it('until the habit is done, paused or gone', () => {
    expect(needed([habit()])).toBe(true)
    expect(needed([habit({ done: [TODAY] })])).toBe(false)
    expect(needed([habit({ pauses: [{ startsOn: TODAY, endsOn: null }] })])).toBe(false)
    expect(needed([])).toBe(false)
  })

  it('while the day can still be ticked', () => {
    expect(needed([habit()], { ...slot, day: '2026-12-21' })).toBe(true)
    expect(needed([habit()], { ...slot, day: '2026-12-20' })).toBe(false)
  })

  it('until the week reached its target, even on a later day', () => {
    const weekly = habit({ schedule: { type: 'weekly', timesPerPeriod: 1 }, done: [TODAY] })
    expect(needed([weekly], { ...slot, day: '2026-12-22' })).toBe(false)
  })

  it('unless it is snoozed or reminders are off', () => {
    const moment = {
      ...EARLY,
      now: at('2026-12-23T05:02:00Z'),
      snoozes: [{ ...slot, until: at('2026-12-23T05:12:00Z') }],
    }
    expect(isReminderNeeded(facts([habit()]), moment, slot)).toBe(false)
    const settings = { enabled: false, generalTime: '20:00', followUps: 2 }
    expect(isReminderNeeded(facts([habit()], { settings }), EARLY, slot)).toBe(false)
  })

  it('for the general one, while any habit without a time is open', () => {
    const general = { habitId: null, day: TODAY, time: '20:00' }
    const read = (done: string[]) => habit({ id: 'read', times: [], done })
    expect(needed([habit(), read([])], general)).toBe(true)
    expect(needed([habit(), read([TODAY])], general)).toBe(false)
  })
})

describe('a routine with a time', () => {
  type RoutineOptions = Omit<HabitOptions, 'times' | 'followUps' | 'pauses' | 'endedOn'> & {
    time?: string
    habitIds?: string[]
    hasSimpleSteps?: boolean
  }
  const routine = ({
    id = 'morning',
    name = 'Morning',
    time = '07:00',
    habitIds = ['pray'],
    hasSimpleSteps = true,
    ...days
  }: RoutineOptions = {}): ReminderRoutine => {
    const { history } = habit(days)
    return { id, name, history, time, habitIds, hasSimpleSteps }
  }
  const withRoutine = (
    options: RoutineOptions = {},
    habits = [habit()],
    moment = EARLY,
    change: Partial<ReminderFacts> = {},
  ) => plan(habits, moment, { routines: [routine(options)], ...change })
  const read = (reminders: ReturnType<typeof plan>, day = TODAY) =>
    reminders
      .filter((each) => each.day === day && each.kind !== 'follow_up')
      .map((each) => `${each.time} ${each.names.join()}`)
  const slot = { habitId: null, routineId: 'morning', day: TODAY, time: '07:00' }

  it('reminds once at its time, with the usual follow-ups', () => {
    const today = withRoutine().filter((each) => each.day === TODAY)
    expect(today).toMatchObject([
      { at: at('2026-12-23T06:00:00Z'), kind: 'first', ...slot, names: ['Morning'] },
      { at: at('2026-12-23T06:15:00Z'), kind: 'follow_up', ...slot },
      { at: at('2026-12-23T06:45:00Z'), kind: 'follow_up', ...slot },
    ])
  })

  it('stands in for the habits inside it, on the days it is planned', () => {
    // Weekdays only: 26 December is a Saturday.
    const schedule: Schedule = { type: 'weekdays', weekdays: [1, 2, 3, 4, 5] }
    const habits = [habit(), habit({ id: 'read', name: 'Read', times: ['08:00'] })]
    const all = withRoutine({ schedule }, habits)
    expect(read(all)).toEqual(['07:00 Morning', '08:00 Read'])
    expect(read(all, '2026-12-26')).toEqual(['06:00 Pray', '08:00 Read'])
  })

  it('takes them out of the general reminder too', () => {
    const habits = [habit({ times: [] }), habit({ id: 'read', name: 'Read', times: [] })]
    expect(read(withRoutine({}, habits))).toEqual(['07:00 Morning', '20:00 Read'])
    const general = { habitId: null, day: TODAY, time: '20:00' }
    const only = facts([habit({ times: [] })], { routines: [routine()] })
    expect(isReminderNeeded(only, EARLY, general)).toBe(false)
  })

  it('is silent once complete, and so is a habit that was skipped in it', () => {
    const all = withRoutine({ done: [TODAY] })
    expect(read(all)).toEqual([])
    expect(read(all, '2026-12-24')).toEqual(['07:00 Morning'])
    const done = facts([habit()], { routines: [routine({ done: [TODAY] })] })
    expect(isReminderNeeded(done, EARLY, slot)).toBe(false)
    expect(isReminderNeeded(facts([habit()], { routines: [routine()] }), EARLY, slot)).toBe(true)
  })

  it('leaves its habits to their own times once its week is full', () => {
    const schedule: Schedule = { type: 'weekly', timesPerPeriod: 1 }
    const all = withRoutine({ schedule, startsOn: '2026-12-21', done: ['2026-12-22'] })
    expect(read(all)).toEqual(['06:00 Pray'])
    // On the very day that filled the week, its habits have had their reminder.
    expect(read(withRoutine({ schedule, startsOn: '2026-12-21', done: [TODAY] }))).toEqual([])
    // 28 December begins a new week.
    expect(read(all, '2026-12-28')).toEqual(['07:00 Morning'])
  })

  it('says nothing on a day when all its habits rest', () => {
    const paused = habit({ pauses: [{ startsOn: TODAY, endsOn: TODAY }] })
    const all = withRoutine({ hasSimpleSteps: false }, [paused])
    expect(read(all)).toEqual([])
    expect(read(all, '2026-12-24')).toEqual(['07:00 Morning'])
  })

  it('snoozes like a habit, and other slots at that time stay', () => {
    const moment = { ...EARLY, snoozes: [{ ...slot, until: at('2026-12-23T06:10:00Z') }] }
    const reading = habit({ id: 'read', name: 'Read', times: ['07:00'], followUps: 0 })
    const today = withRoutine({}, [reading], moment).filter((each) => each.day === TODAY)
    expect(today.map(({ kind, names }) => [kind, names[0]])).toEqual([
      ['first', 'Read'],
      ['snooze', 'Morning'],
    ])
  })

  it('belongs to the day before when it comes before the day ends', () => {
    const late = withRoutine({ time: '00:30' }, [], EARLY, { dayEndsAt: 180 })
    expect(on(late)).toEqual(['23:30', '23:45', '00:15'])
    const [first] = late.filter((each) => each.day === TODAY)
    expect(first?.at).toEqual(at('2026-12-23T23:30:00Z'))
  })

  it('keeps its numbers from one plan to the next, apart from those of habits', () => {
    const ids = (all: ReturnType<typeof plan>) => all.map((each) => each.id)
    const all = withRoutine({}, [habit({ id: 'read', times: ['07:00'] })])
    expect(ids(withRoutine({}, [habit({ id: 'read', times: ['07:00'] })]))).toEqual(ids(all))
    expect(new Set(ids(all)).size).toBe(all.length)
  })

  it('is off with the main switch', () => {
    const settings = { enabled: false, generalTime: '20:00', followUps: 2 }
    expect(withRoutine({}, [habit()], EARLY, { settings })).toEqual([])
  })
})
