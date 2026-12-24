import { expect, it } from 'vitest'
import { addDays, dayOf } from '../day'
import { inQuietHours, NOTIFY_TYPES, TASK_REMINDS } from '../notify'
import type { ReminderFacts, ReminderMoment } from './facts'
import { isReminderNeeded, planReminders } from './plan'
import { isUsersOwn } from './slots'
import { facts, habit, only, task } from './testing'

/** Numbers that look random and are the same on every run. */
function dice(seed: number) {
  let state = seed
  const roll = (sides: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff
    return (state >> 8) % sides
  }
  const two = (n: number) => String(n).padStart(2, '0')
  return {
    roll,
    some: <T>(most: number, make: (n: number) => T) =>
      Array.from({ length: roll(most + 1) }, (_, n) => make(n)),
    one: <T>(from: readonly T[]) => from[roll(from.length)] as T,
    // Few different ones, so that many things fall on the same minute.
    time: () => `${two(roll(24))}:${two(roll(2) * 30)}`,
  }
}

const ZONES = [
  'Africa/Lagos',
  'America/New_York',
  'Europe/Berlin',
  'Asia/Kathmandu',
  'Pacific/Apia',
]
/** The clocks change in some of these weeks. */
const STARTS = [
  '2026-10-23T22:10:00Z',
  '2026-10-30T05:40:00Z',
  '2027-03-11T12:00:00Z',
  '2027-03-26T01:05:00Z',
]

function anything(seed: number): { given: ReminderFacts; moment: ReminderMoment } {
  const { roll, some, one, time } = dice(seed)
  const now = new Date(Date.parse(one(STARTS)) + roll(72) * 1_200_000)
  const timeZone = one(ZONES)
  const dayEndsAt = one([0, 0, 90, 300])
  const today = dayOf(now, timeZone, dayEndsAt)
  const day = () => addDays(today, roll(20) - 4)
  const types = NOTIFY_TYPES.filter(() => roll(5) > 0)
  const settings = only(types, {
    habits: { time: time(), followUps: roll(3) },
    morning: { time: time() },
    evening: { time: time() },
    review: { time: time() },
  })
  const given = facts({
    settings: { ...settings, quiet: roll(3) ? { from: time(), to: time() } : null },
    dayEndsAt,
    weekStart: one(['monday', 'sunday']),
    habits: some(5, (n) =>
      habit({
        id: `h${n}`,
        name: `H${n}`,
        times: some(3, time),
        done: some(3, day),
        schedule: one([{ type: 'daily' }, { type: 'weekly', timesPerPeriod: 2 }]),
      }),
    ),
    tasks: some(6, (n) =>
      task(`t${n}`, day(), roll(3) ? time() : null, {
        remind: one([null, ...TASK_REMINDS]),
        reminderAt: new Date(now.getTime() + roll(200) * 3_600_000).toISOString(),
      }),
    ),
    lateTasks: roll(3),
    deadlines: some(3, (n) => ({
      type: one(['goal', 'milestone']),
      id: `d${n}`,
      title: `D${n}`,
      day: day(),
    })),
    checkIns: some(2, () => today),
    firstUse: one([null, addDays(today, -30)]),
  })
  const moment = { now, timeZone, snoozes: [] }
  // Something that came earlier was put off.
  const [first] = planReminders(given, { ...moment, now: new Date(now.getTime() - 10 * 60_000) })
  if (!first || roll(2)) return { given, moment }
  const until = new Date(now.getTime() + roll(600_000))
  return { given, moment: { ...moment, snoozes: [{ slots: first.parts, until }] } }
}

it('holds for anything that can be planned', () => {
  let planned = 0
  for (let seed = 1; seed <= 80; seed++) {
    const { given, moment } = anything(seed)
    const plan = planReminders(given, moment)
    planned += plan.length
    const say = `seed ${seed}`
    expect(planReminders(structuredClone(given), moment), say).toEqual(plan)
    expect(plan.length, say).toBeLessThanOrEqual(250)
    expect(new Set(plan.map(({ id }) => id)).size, say).toBe(plan.length)

    const times = plan.map(({ at }) => at.getTime())
    expect(times, say).toEqual(times.toSorted((a, b) => a - b))
    if (times[0]) expect(times[0], say).toBeGreaterThan(moment.now.getTime())

    // Nothing in the quiet hours, and only one of the app's own at a time.
    expect(
      plan.filter(({ time }) => inQuietHours(given.settings.quiet, time)),
      say,
    ).toEqual([])
    const own = plan.filter(({ kind, parts }) => kind !== 'snooze' && !parts.some(isUsersOwn))
    expect(new Set(own.map(({ at }) => at.getTime())).size, say).toBe(own.length)

    // Nothing says the same thing twice, and the one that says it is over is the last.
    for (const { parts } of plan) {
      const said = parts.map(({ type, id, day, time }) => [type, id, day, time].join())
      expect(new Set(said).size, say).toBe(said.length)
    }
    const paused = plan.findIndex(({ parts }) => parts[0]?.type === 'paused')
    if (paused >= 0) expect(paused, say).toBe(plan.length - 1)

    // What comes is still wanted at the moment it comes.
    for (const { at, parts } of plan.slice(0, 5)) {
      if (parts[0]?.type === 'paused') continue
      const then = { ...moment, now: at, snoozes: [] }
      expect(isReminderNeeded(given, then, parts), say).toBe(true)
    }
  }
  expect(planned).toBeGreaterThan(1000)
}, 20_000)
