import { addDays, type Day, dayOf } from '../day'
import { LATE_DAYS } from '../schedule'
import { type Coming, comingOf } from './coming'
import type { PlannedReminder, ReminderFacts, ReminderMoment } from './facts'
import { withIds } from './ids'
import { partOf, viewOf } from './parts'
import { timeAt } from './quiet'
import { isSameSlot, isUsersOwn, type ReminderSlot } from './slots'

const DAYS_AHEAD = 7
/** After the last one, this many more days are looked at. If something would come, the user is told that it won't. */
const DAYS_LOOKED_AT = 2 * DAYS_AHEAD
const DAY = 24 * 60 * 60_000
/** Android refuses an app's 501st alarm. Half of that is days of reminders, and quick to go through. */
const MOST_AT_ONCE = 250

/** The tasks that matter: from the day a reminder on the screen can be from, to the last one that is looked at. */
export const firstReminderDay = (today: Day): Day => addDays(today, -LATE_DAYS)
export const lastReminderDay = (today: Day): Day => addDays(today, DAYS_LOOKED_AT + 1)

type Draft = Omit<PlannedReminder, 'id'> & { key: string }

/** Every notification of the next seven days, nearest first. The last one says so, if there would be more. */
export function planReminders(facts: ReminderFacts, moment: ReminderMoment): PlannedReminder[] {
  if (!facts.settings.enabled) return []
  const { now, timeZone } = moment
  const coming = comingOf(facts, moment)
  const until = new Date(now.getTime() + DAYS_AHEAD * DAY)
  const evenings: Date[] = []
  for (let ahead = -1; ahead <= DAYS_AHEAD; ahead++) {
    const evening = coming.eveningOf(addDays(coming.today, ahead))
    if (evening > now && evening <= until) evenings.push(evening)
  }
  const end = evenings.at(-1) ?? until

  const all = [...coming.snoozed(), ...coming.tasks()]
  const isMore = () => all.some(({ at }) => at > end)
  // From yesterday, for what the night held back.
  for (let ahead = -1; ahead <= DAYS_LOOKED_AT; ahead++) {
    if (ahead > DAYS_AHEAD && isMore()) break
    all.push(...coming.day(addDays(coming.today, ahead)))
  }

  const drafts = together(all.filter(({ at }) => at <= end)).map(([first, ...rest]) => ({
    ...shownAt(first.at, first.on, timeZone),
    kind: first.kind,
    parts: [first, ...rest].map(({ part }) => part),
    key: [first, ...rest].map(keyOf).join(),
  }))
  const isFull = drafts.length > MOST_AT_ONCE - (isMore() ? 1 : 0)
  if (!isFull && !isMore()) return withIds(drafts)

  const cutAt = isFull ? drafts[MOST_AT_ONCE - 1]?.at : undefined
  const last = (cutAt && evenings.find((evening) => evening >= cutAt)) ?? end
  const isReplaced = ({ at, parts }: Draft) =>
    at.getTime() === last.getTime() && !parts.some(isUsersOwn)
  return withIds([
    ...drafts.slice(0, MOST_AT_ONCE - 1).filter((draft) => !isReplaced(draft)),
    pausedAt(last, facts, timeZone),
  ])
}

/** Should a notification that has already come stay on the screen? It does while anything in it is still open. */
export function isReminderNeeded(
  facts: ReminderFacts,
  { now, timeZone, snoozes, reviewed }: ReminderMoment,
  slots: readonly ReminderSlot[],
): boolean {
  if (!facts.settings.enabled) return false
  const today = dayOf(now, timeZone, facts.dayEndsAt)
  const view = viewOf(facts, today, reviewed)
  const isSnoozed = (slot: ReminderSlot) =>
    snoozes.some(({ until, slots }) => until > now && slots.some((each) => isSameSlot(each, slot)))
  return slots.some((slot) => !isSnoozed(slot) && partOf(view, slot, today) !== null)
}

type Group = [Coming, ...Coming[]]

/**
 * Nearest first, with what belongs together as one: the app's own things at the same minute, what one tap on Snooze
 * put off, and what the quiet hours held back. Each habit, routine and task otherwise stays apart, because it has its
 * own buttons.
 */
function together(all: Coming[]): Group[] {
  const minutes = new Map<number, Coming[]>()
  for (const one of all) {
    const at = one.at.getTime()
    minutes.set(at, [...(minutes.get(at) ?? []), one])
  }
  return [...minutes.entries()].sort(([a], [b]) => a - b).flatMap(([, here]) => groupsIn(here))
}

function groupsIn(here: Coming[]): Group[] {
  const held = here
    .filter(isHeld)
    .sort((a, b) => a.wanted.getTime() - b.wanted.getTime())
    .filter((one, index, all) => index === all.findIndex(({ part }) => isSameSlot(part, one.part)))
  const isGathered = held.length > 1 && held.some(({ part }) => isUsersOwn(part))
  const groups = new Map<unknown, Coming[]>()
  for (const one of [...held, ...here.filter((each) => !isHeld(each))]) {
    const isAlone = isUsersOwn(one.part) && !(isHeld(one) && isGathered)
    const snooze = isHeld(one) ? undefined : one.snooze
    const group = snooze ?? (isAlone ? one : 'app')
    groups.set(group, [...(groups.get(group) ?? []), one])
  }
  return [...groups.values()] as Group[]
}

const isHeld = ({ kind }: Coming) => kind === 'held'

const shownAt = (at: Date, on: Day, timeZone: string) => ({
  at,
  on,
  date: dayOf(at, timeZone),
  time: timeAt(at, timeZone),
})

const keyOf = ({ part: { type, id, day, time }, step }: Coming) =>
  [id ?? type, day, time, step].join(' ')

function pausedAt(at: Date, facts: ReminderFacts, timeZone: string): Draft {
  const on = dayOf(at, timeZone, facts.dayEndsAt)
  const shown = shownAt(at, on, timeZone)
  const slot = { type: 'paused' as const, day: on, time: shown.time }
  // One number for all of them, so that each new plan moves the same one on.
  return { ...shown, kind: 'first', parts: [{ ...slot, names: [] }], key: 'paused' }
}
