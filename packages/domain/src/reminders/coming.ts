/** Everything that would come, one by one and each at its moment, before what belongs together becomes one. */
import { addDays, type Day, dayOf, momentOf } from '../day'
import { taskReminderAt } from '../notify'
import type { PlannedReminder, ReminderFacts, ReminderMoment, ReminderPart } from './facts'
import { FOLLOW_UPS_AFTER, timedOn } from './open'
import { isNear, partOf, viewOf } from './parts'
import { afterQuiet, clockOf } from './quiet'
import { isSameSlot, type ReminderSlot } from './slots'

const MINUTE = 60_000

export interface Coming {
  at: Date
  /** The same, unless the quiet hours held it back. */
  wanted: Date
  on: Day
  kind: PlannedReminder['kind']
  /** Tells a follow-up from the first one. */
  step: string
  part: ReminderPart
  /** Which tap on Snooze it is from. */
  snooze?: number
}

export function comingOf(facts: ReminderFacts, moment: ReminderMoment) {
  const { settings, dayEndsAt } = facts
  const { now, timeZone, snoozes, reviewed } = moment
  const dayAt = (at: Date) => dayOf(at, timeZone, dayEndsAt)
  const today = dayAt(now)
  const view = viewOf(facts, today, reviewed)
  const isSnoozed = (slot: ReminderSlot) =>
    snoozes.some(({ slots }) => slots.some((each) => isSameSlot(each, slot)))
  // Asking for a time zone is slow, and many things come at the same few moments.
  const afterNight = kept((at: Date) => afterQuiet(settings.quiet, at, timeZone), Number)
  const dayWhen = kept(dayAt, Number)
  // A time before the day ends, such as 00:30, comes on the next date.
  const momentAt = kept(
    ({ day, time }: Pick<ReminderSlot, 'day' | 'time'>) => {
      const date = time < clockOf(dayEndsAt) ? addDays(day, 1) : day
      return momentOf(date, time, timeZone)
    },
    ({ day, time }) => `${day} ${time}`,
  )

  /** One at a moment, or at the end of the quiet hours around it. Nothing when it has passed or isn't needed. */
  function come(
    slot: ReminderSlot,
    wanted: Date,
    kind: PlannedReminder['kind'],
    step: string,
    snooze?: number,
  ): Coming[] {
    const at = afterNight(wanted)
    if (at <= now) return []
    const on = dayWhen(at)
    const part = partOf(view, slot, on)
    if (!part) return []
    return [{ at, wanted, on, kind: at > wanted ? 'held' : kind, step, part, snooze }]
  }

  function habitsOn(day: Day): Coming[] {
    if (!settings.habits.enabled) return []
    const dayEnd = momentAt({ day: addDays(day, 1), time: clockOf(dayEndsAt) })
    const timed = timedOn(facts, day, today).flatMap(({ times: all, ...about }) => {
      const times = [...new Map(all.map((each) => [each.time, each])).values()]
        .map((each) => ({ ...each, at: momentAt({ day, time: each.time }) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime())
      return times.flatMap(({ time, followUps, at }, index) => {
        const slot = { ...about, day, time }
        if (isSnoozed(slot)) return []
        const stop = times[index + 1]?.at ?? dayEnd
        const first = afterNight(at)
        const again = FOLLOW_UPS_AFTER.slice(0, followUps ?? settings.habits.followUps)
          .map((minutes) => new Date(at.getTime() + minutes * MINUTE))
          .filter((next) => next < stop && !isTooSoon(next, at, first))
        return [at, ...again].flatMap((next, step) =>
          come(slot, next, step === 0 ? 'first' : 'follow_up', `${step}`),
        )
      })
    })
    return [...timed, ...appOwn({ type: 'general', day, time: settings.habits.time }, day)]
  }

  const appOwn = (slot: ReminderSlot, day: Day): Coming[] =>
    isSnoozed(slot) ? [] : come(slot, momentAt({ day, time: slot.time }), 'first', '0')

  return {
    today,

    /** The end of the horizon goes by it. */
    eveningOf: (day: Day): Date => afterNight(momentAt({ day, time: settings.evening.time })),

    snoozed: (): Coming[] =>
      snoozes.flatMap(({ slots, until }, index) =>
        slots.flatMap((slot) => come(slot, until, 'snooze', 'snooze', index)),
      ),

    tasks: (): Coming[] =>
      [...view.tasks.values()].flatMap(({ task, slot }) => {
        const at = taskReminderAt(task, timeZone)
        // It has no follow-ups that a snooze would replace. One that is still ahead was asked for since.
        return at ? come(slot, at, 'first', '0') : []
      }),

    day: (day: Day): Coming[] => {
      const { morning, evening, review } = settings
      // Held back until the next day, it says what is true on that one.
      const on = dayWhen(afterNight(momentAt({ day, time: morning.time })))
      const inMorning: ReminderSlot[] = [
        { type: 'morning', day: on, time: morning.time },
        ...facts.deadlines
          .filter((deadline) => isNear(deadline, on))
          .map(({ type, id }) => ({ type, id, day: on, time: morning.time })),
      ]
      return [
        ...habitsOn(day),
        ...inMorning.flatMap((slot) => appOwn(slot, day)),
        ...appOwn({ type: 'evening', day, time: evening.time }, day),
        ...appOwn({ type: 'review', day, time: review.time }, day),
      ]
    },
  }
}

/** Works each answer out once. */
function kept<Ask, Answer>(work: (ask: Ask) => Answer, keyOf: (ask: Ask) => string | number) {
  const known = new Map<string | number, Answer>()
  return (ask: Ask): Answer => {
    const key = keyOf(ask)
    const answer = known.get(key) ?? work(ask)
    known.set(key, answer)
    return answer
  }
}

/** Does a follow-up come right after the first one, because the quiet hours held that back? */
const isTooSoon = (next: Date, wanted: Date, first: Date) =>
  first > wanted &&
  next > first &&
  next.getTime() - first.getTime() < (FOLLOW_UPS_AFTER[0] ?? 0) * MINUTE
