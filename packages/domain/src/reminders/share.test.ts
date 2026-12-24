import { describe, expect, it } from 'vitest'
import { isCovered, listOf, type SavedList } from './cover'
import type { PlannedReminder, ReminderFacts, ReminderMoment } from './facts'
import { planReminders, type SharedPlan, shareReminders } from './plan'
import { ALL, at, EARLY, facts, habit, lines, NIGHT, only, TODAY, task } from './testing'

const MANY: Partial<ReminderFacts> = {
  settings: ALL,
  firstUse: '2026-12-01',
  lateTasks: 1,
  habits: [
    habit({ times: ['06:00', '19:50'] }),
    habit({ id: 'read', name: 'Read', times: [] }),
    habit({ id: 'gym', name: 'Gym', schedule: { type: 'weekly', timesPerPeriod: 3 } }),
  ],
  tasks: [task('Call', '2026-12-29', '20:30'), task('Fly', '2027-01-08', '05:00')],
  deadlines: [{ type: 'goal', id: 'Run', title: 'Run', day: '2027-01-10' }],
}
const share = (
  change: Partial<ReminderFacts>,
  moment: Partial<ReminderMoment> = {},
  most?: number,
) => shareReminders(facts(change), { ...EARLY, ...moment }, most)
const alone = (change: Partial<ReminderFacts>, moment: Partial<ReminderMoment> = {}) =>
  planReminders(facts(change), { ...EARLY, ...moment })
const sent = (planned: PlannedReminder[]) =>
  planned.map(({ id, at, parts, kind }) => ({
    id,
    at: at.toISOString(),
    kind,
    names: parts.map(({ names }) => names),
    slots: parts.map(({ type, id, day, time }) => ({ type, ...(id && { id }), day, time })),
  }))
const saved = ({ server }: SharedPlan): SavedList => listOf(sent(server))
const covers = (before: SharedPlan, now: SharedPlan) =>
  isCovered(saved(before), saved(now), now.until)
const isPaused = ({ parts }: PlannedReminder) => parts[0]?.type === 'paused'
const later = (days: number, moment = EARLY) => ({
  ...moment,
  now: new Date(moment.now.getTime() + days * 86_400_000),
})

describe('the plan for the phone and the server', () => {
  it('gives the server days 8 to 21, and says there that the reminders are over', () => {
    const { phone, server, until } = share({ habits: [habit()], settings: only(['habits']) })
    expect(until).toEqual(at('2026-12-29T19:00:00Z'))
    expect(lines(phone).at(-1)).toBe('12-29T05:45 habit Pray')
    expect(lines(server)[0]).toBe('12-30T05:00 habit Pray')
    expect(lines(server).at(-1)).toBe('01-12T19:00 paused')
    expect(server.slice(0, -1).some(isPaused) || phone.some(isPaused)).toBe(false)
  })

  it('for an iPhone the server has all of it, from the first minute on', () => {
    const given = { habits: [habit()], settings: only(['habits']) }
    const all = shareReminders(facts(given), EARLY, undefined, true)
    const { phone, server } = share(given)
    expect(all.phone).toEqual([])
    expect(all.until).toEqual(EARLY.now)
    expect(sent(all.server)).toEqual(sent([...phone, ...server]))
    // Tomorrow its list still says what is planned then, as far as it goes.
    const tomorrow = shareReminders(facts(given), later(1), undefined, true)
    expect(covers(all, tomorrow)).toBe(true)
  })

  it('says nothing about an end when nothing comes after it', () => {
    const { phone, server } = share({ tasks: [task('Call', '2027-01-04', '15:00')], settings: ALL })
    expect(server.some(isPaused)).toBe(true) // the evenings go on
    const tasks = share({
      tasks: [task('Call', '2027-01-04', '15:00')],
      settings: only(['tasks']),
    })
    expect(lines([...tasks.phone, ...tasks.server])).toEqual(['01-04T14:00 task Call'])
    expect(phone.length).toBeGreaterThan(0)
  })

  it('looks far enough ahead to know that something comes after day 21', () => {
    const tasks = [task('Call', '2027-01-18', '15:00')]
    const { phone, server } = share({ tasks, settings: only(['tasks']) })
    expect(phone).toEqual([])
    expect(lines(server)).toEqual(['01-12T19:00 paused'])
  })

  it('sends nothing with the main switch off', () => {
    const settings = { ...ALL, enabled: false }
    expect(share({ ...MANY, settings })).toMatchObject({ phone: [], server: [] })
  })

  const moments: [string, Partial<ReminderFacts>, ReminderMoment][] = [
    ['on a usual day', MANY, EARLY],
    ['just before the evening', MANY, { ...EARLY, now: at('2026-12-23T18:59:59Z') }],
    ['at the evening itself', MANY, { ...EARLY, now: at('2026-12-23T19:00:00Z') }],
    ['with quiet hours', { ...MANY, settings: { ...ALL, quiet: NIGHT } }, EARLY],
    [
      'with quiet hours around the evening',
      {
        ...MANY,
        settings: only(['habits', 'evening'], { evening: { time: '23:00' }, quiet: NIGHT }),
      },
      EARLY,
    ],
    ['with a day that ends at 3:00', { ...MANY, dayEndsAt: 180 }, EARLY],
    [
      'while the clocks change',
      MANY,
      { ...EARLY, timeZone: 'Europe/Berlin', now: at('2027-03-20T05:00:00Z') },
    ],
  ]
  it.each(moments)(
    'leaves nothing out and has nothing twice at the border, %s',
    (_, change, moment) => {
      const { phone, server, until } = share(change, moment)
      expect(phone.every(({ at }) => at <= until)).toBe(true)
      expect(server.every(({ at }) => at > until)).toBe(true)
      const ids = [...phone, ...server].map(({ id }) => id)
      expect(new Set(ids).size).toBe(ids.length)

      // Alone, the phone has the same until its last evening. There the one that says it is over stands in.
      const own = alone(change, moment)
      expect(own.at(-1)).toMatchObject({ at: until })
      const before = (planned: PlannedReminder[]) => planned.filter(({ at }) => at < until)
      expect(before(own)).toEqual(before(phone))
      // And what follows is what the phone would set by itself a day later.
      const tomorrow = share(change, later(1, moment))
      const both = [...phone, ...server].filter(
        (one) => one.at > later(1, moment).now && one.at <= tomorrow.until,
      )
      expect(sent(both)).toEqual(sent(tomorrow.phone))
    },
  )

  it('lets the server begin where a full phone stops, never in the middle of a minute', () => {
    const habits = Array.from({ length: 60 }, (_, n) => habit({ id: `h${n}`, times: ['06:00'] }))
    const { phone, server, until } = share({ habits, settings: only(['habits']) })
    // 60 at a time. The fifth lot would pass 250.
    expect(phone).toHaveLength(240)
    expect(until).toEqual(at('2026-12-24T05:00:00Z'))
    expect(server[0]?.at).toEqual(at('2026-12-24T05:15:00Z'))
  })

  it('cuts the far end when it is too much for the server, and says so there', () => {
    const { server } = share(MANY, {}, 30)
    expect(server.length).toBeLessThanOrEqual(30)
    expect(server.slice(0, 28)).toEqual(share(MANY).server.slice(0, 28))
    expect(server.filter(isPaused)).toEqual([server.at(-1)])
    expect(server.at(-1)?.at.getUTCHours()).toBe(19)
  })
})

describe('is the server’s list still right?', () => {
  const first = share(MANY)

  it.each([0, 1, 3, 6, 10, 13])('yes, %i days later, if nothing changed', (days) => {
    expect(covers(first, share(MANY, later(days)))).toBe(true)
  })

  it('no, once its end is part of what the phone sets itself', () => {
    expect(covers(first, share(MANY, later(14)))).toBe(false)
  })

  it('what the phone and that older list send together is the plan, once each', () => {
    const now = share(MANY, later(3))
    const rest = first.server.filter(({ at }) => at > now.until)
    const all = [...now.phone, ...rest]
    const fresh = [...now.phone, ...now.server].filter(({ at }) => at < (rest.at(-1)?.at ?? at))
    expect(sent(all.slice(0, -1))).toEqual(sent(fresh))
    expect(isPaused(all.at(-1) as PlannedReminder)).toBe(true)
  })

  it('no, after something in it changed, and yes when only today did', () => {
    const habits = MANY.habits ?? []
    const renamed = [habit({ name: 'Rise', times: ['06:00', '19:50'] }), ...habits.slice(1)]
    expect(covers(first, share({ ...MANY, habits: renamed }))).toBe(false)
    expect(covers(first, share({ ...MANY, habits: habits.slice(1) }))).toBe(false)
    const ticked = [habit({ times: ['06:00', '19:50'], done: [TODAY] }), ...habits.slice(1)]
    expect(covers(first, share({ ...MANY, habits: ticked }))).toBe(true)
  })

  it('no, in another time zone or with other quiet hours', () => {
    expect(covers(first, share(MANY, { timeZone: 'America/New_York' }))).toBe(false)
    const settings = { ...ALL, quiet: NIGHT }
    expect(covers(first, share({ ...MANY, settings }))).toBe(false)
  })

  it('no, when the phone now stops before the list begins', () => {
    const back = { ...EARLY, now: at('2026-12-20T04:30:00Z') }
    expect(covers(first, share(MANY, back))).toBe(false)
  })

  it('an empty list is right as long as nothing is coming', () => {
    const none = share({ settings: only(['tasks']) })
    expect(none.server).toEqual([])
    expect(covers(none, none)).toBe(true)
    const tasks = [task('Call', '2027-01-04', '15:00')]
    expect(covers(none, share({ tasks, settings: only(['tasks']) }))).toBe(false)
  })
})
