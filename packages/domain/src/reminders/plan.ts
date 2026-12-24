import { addDays, type Day, dayOf, shownAt } from '../day'
import { LATE_DAYS } from '../schedule'
import { type Coming, comingOf } from './coming'
import type { PlannedReminder, ReminderFacts, ReminderMoment } from './facts'
import { withIds } from './ids'
import { partOf, viewOf } from './parts'
import { isSameSlot, isUsersOwn, type ReminderSlot } from './slots'

/** The phone sets these days itself. The server has those after them, for whoever doesn't open the app that long. */
const PHONE_DAYS = 7
const SERVER_DAYS = 21
/** After the end, this many more days are looked at. If something would come, the user is told that it won't. */
const DAYS_LOOKED_FURTHER = 7
const DAY = 24 * 60 * 60_000
/** Android refuses an app's 501st alarm. Half of that is days of reminders, and quick to go through. */
const MOST_ON_PHONE = 250
/** The server takes 200 for each device. One stays free for the test in Settings. */
const MOST_ON_SERVER = 199

/** The tasks that matter: from the day a reminder on the screen can be from, to the last one that is looked at. */
export const firstReminderDay = (today: Day): Day => addDays(today, -LATE_DAYS)
export const lastReminderDay = (today: Day): Day =>
  addDays(today, SERVER_DAYS + DAYS_LOOKED_FURTHER + 1)

/** The last day that any device or the server has reminders for. */
export const lastPlannedDay = (today: Day): Day => addDays(today, SERVER_DAYS)

type Draft = Omit<PlannedReminder, 'id'> & { key: string }

/** Every notification of the next seven days, nearest first. The last one says so, if there would be more. */
export function planReminders(facts: ReminderFacts, moment: ReminderMoment): PlannedReminder[] {
  if (!facts.settings.enabled) return []
  const ahead = lookAhead(facts, moment, PHONE_DAYS)
  return withIds(closed(ahead.drafts, MOST_ON_PHONE, ahead))
}

export interface SharedPlan {
  phone: PlannedReminder[]
  server: PlannedReminder[]
  /** The phone's part ends with this moment, and the server's begins after it. */
  until: Date
}

/**
 * The same plan for 21 days, shared between the phone and the server. With `serverOnly`, for a phone that can't set any
 * itself, the server has all of it. Nothing is in both, nothing is left out between
 * them, and only the server's part can end with the one that says the reminders are over.
 */
export function shareReminders(
  facts: ReminderFacts,
  moment: ReminderMoment,
  mostOnServer = MOST_ON_SERVER,
  serverOnly = false,
): SharedPlan {
  if (!facts.settings.enabled) return { phone: [], server: [], until: moment.now }
  const ahead = lookAhead(facts, moment, SERVER_DAYS)
  const { drafts } = ahead
  const lastEvening = serverOnly ? moment.now : ahead.lastEvening(PHONE_DAYS)
  let onPhone = drafts.filter(({ at }) => at <= lastEvening).length
  const isFull = onPhone > MOST_ON_PHONE
  if (isFull) {
    onPhone = MOST_ON_PHONE
    // What comes at the same minute stays together, because the border is a moment.
    const isSplit = () => drafts[onPhone - 1]?.at.getTime() === drafts[onPhone]?.at.getTime()
    while (onPhone > 0 && isSplit()) onPhone--
  }
  const planned = withIds([
    ...drafts.slice(0, onPhone),
    ...closed(drafts.slice(onPhone), mostOnServer, ahead),
  ])
  return {
    phone: planned.slice(0, onPhone),
    server: planned.slice(onPhone),
    until: isFull ? (drafts[onPhone - 1]?.at ?? moment.now) : lastEvening,
  }
}

type Ahead = ReturnType<typeof lookAhead>

/** Everything that comes until the last evening of so many days, and whether there would be more. */
function lookAhead(facts: ReminderFacts, moment: ReminderMoment, days: number) {
  const { now, timeZone } = moment
  const coming = comingOf(facts, moment)
  const evenings: Date[] = []
  for (let ahead = -1; ahead <= days; ahead++) {
    const evening = coming.eveningOf(addDays(coming.today, ahead))
    if (evening > now) evenings.push(evening)
  }
  const lastEvening = (within: number): Date => {
    const until = new Date(now.getTime() + within * DAY)
    return evenings.findLast((evening) => evening <= until) ?? until
  }
  const end = lastEvening(days)

  const all = [...coming.snoozed(), ...coming.tasks()]
  const isMore = () => all.some(({ at }) => at > end)
  // From yesterday, for what the night held back.
  for (let ahead = -1; ahead <= days + DAYS_LOOKED_FURTHER; ahead++) {
    if (ahead > days && isMore()) break
    all.push(...coming.day(addDays(coming.today, ahead)))
  }
  const drafts = together(all.filter(({ at }) => at <= end)).map(([first, ...rest]) => ({
    ...comes(first.at, first.on, timeZone),
    kind: first.kind,
    parts: [first, ...rest].map(({ part }) => part),
    key: [first, ...rest].map(keyOf).join(),
  }))
  return {
    drafts,
    isMore: isMore(),
    evenings,
    end,
    lastEvening,
    pausedAt: (at: Date) => pausedAt(at, facts, timeZone),
  }
}

/** At most so many. If there would be more, the last one says that the reminders are over. */
function closed(drafts: Draft[], most: number, { isMore, evenings, end, pausedAt }: Ahead) {
  const isFull = drafts.length > most - (isMore ? 1 : 0)
  if (!isFull && !isMore) return drafts
  const cutAt = isFull ? drafts[most - 1]?.at : undefined
  const last = (cutAt && evenings.find((evening) => evening >= cutAt)) ?? end
  const isReplaced = ({ at, parts }: Draft) =>
    at.getTime() === last.getTime() && !parts.some(isUsersOwn)
  return [...drafts.slice(0, most - 1).filter((draft) => !isReplaced(draft)), pausedAt(last)]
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

function comes(at: Date, on: Day, timeZone: string) {
  const shown = shownAt(at, timeZone)
  return { at, on, date: shown.slice(0, 10), time: shown.slice(11, 16) }
}

const keyOf = ({ part: { type, id, day, time }, step }: Coming) =>
  [id ?? type, day, time, step].join(' ')

function pausedAt(at: Date, facts: ReminderFacts, timeZone: string): Draft {
  const on = dayOf(at, timeZone, facts.dayEndsAt)
  const shown = comes(at, on, timeZone)
  const slot = { type: 'paused' as const, day: on, time: shown.time }
  // One number for all of them, so that each new plan moves the same one on.
  return { ...shown, kind: 'first', parts: [{ ...slot, names: [] }], key: 'paused' }
}
