/**
 * Taps on notifications. A tap can arrive before the user's data is open, and Android can hand over the same one again
 * days later, when it rebuilds the app from recent apps. So taps are kept until they are dealt with, and remembered
 * after that.
 */
import { isSameSlot, type ReminderSlot, readSlots, type Snooze } from '@goalwren/domain'
import { type ReminderAction, SNOOZE_MINUTES } from '@goalwren/platform/reminders'
import { create } from 'zustand'
import { readNote, saveNote } from './phone-store'

const KEY = 'goalwren.reminder-taps'
const REMEMBERED = 100
/** After failing this often, a tap is given up. Otherwise it would be tried for ever. */
const TRIES = 3
/** A little longer than a missed day can still be ticked. */
const KEEP_SNOOZE = 4 * 24 * 60 * 60_000

export type Tap = {
  action: 'done' | 'open'
  slots: readonly ReminderSlot[]
  /** When the notification came, and when it was tapped, as ISO times. */
  at: string
  tapped: string
  /** How often it could not be handled. */
  failed?: number
}
type SavedSnooze = { slots: readonly ReminderSlot[]; until: string }
type Taps = {
  waiting: Tap[]
  /** Which reminders were answered. */
  seen: string[]
  snoozes: SavedSnooze[]
}

const NONE: Taps = { waiting: [], seen: [], snoozes: [] }

type Old = { slots?: unknown; slot?: unknown }
/** Also what an older version kept: one `slot` for a tap, and a snooze that was the slot itself. */
function load(): Taps {
  const saved = readNote<Partial<Taps>>(KEY, {})
  const now = new Date().toISOString()
  const isAboutSomething = ({ slots }: { slots: readonly ReminderSlot[] }) => slots.length > 0
  return {
    seen: saved.seen ?? [],
    waiting: (saved.waiting ?? [])
      .map((tap: Tap & Old) => ({
        action: tap.action,
        slots: readSlots(tap.slots ?? tap.slot),
        at: tap.at ?? now,
        tapped: tap.tapped ?? now,
        ...(tap.failed && { failed: tap.failed }),
      }))
      .filter(isAboutSomething),
    snoozes: (saved.snoozes ?? [])
      .map((snooze: SavedSnooze & Old) => ({
        slots: readSlots(snooze.slots ?? snooze),
        until: snooze.until,
      }))
      .filter(isAboutSomething),
  }
}

export const useTaps = create<Taps>(load)

function save(change: Partial<Taps>) {
  useTaps.setState(change)
  const { waiting, seen, snoozes } = useTaps.getState()
  saveNote(KEY, { waiting, seen, snoozes })
}

export function recordTap({ id, at, slots, action }: ReminderAction) {
  const { waiting, seen, snoozes } = useTaps.getState()
  const mark = `${id} ${at.toISOString()}`
  if (seen.includes(mark)) return
  save({ seen: [...seen, mark].slice(-REMEMBERED) })
  if (action !== 'snooze') {
    const tapped = new Date().toISOString()
    save({ waiting: [...waiting, { action, slots, at: at.toISOString(), tapped }] })
    return
  }
  const now = Date.now()
  const until = new Date(now + SNOOZE_MINUTES * 60_000).toISOString()
  const isSnoozedNow = (slot: ReminderSlot) => slots.some((each) => isSameSlot(each, slot))
  const others = snoozes
    .filter((each) => Date.parse(each.until) > now - KEEP_SNOOZE)
    .map((each) => ({ ...each, slots: each.slots.filter((slot) => !isSnoozedNow(slot)) }))
    .filter((each) => each.slots.length > 0)
  save({ snoozes: [...others, { slots, until }] })
}

export const currentSnoozes = (): Snooze[] =>
  useTaps.getState().snoozes.map((snooze) => ({ ...snooze, until: new Date(snooze.until) }))

let last: Promise<void> = Promise.resolve()

/**
 * Gives each waiting tap to `handle`, one at a time. If that fails, the tap waits for the next try, and the others don't
 * wait for it.
 */
export function handleTaps(handle: (tap: Tap) => Promise<void>): Promise<void> {
  const next = last.then(async () => {
    const problems: unknown[] = []
    for (const tap of useTaps.getState().waiting) {
      try {
        await handle(tap)
      } catch (error) {
        problems.push(error)
        tap.failed = (tap.failed ?? 0) + 1
        if (tap.failed < TRIES) {
          // Only noted. A new list would be handled again at once.
          save({})
          continue
        }
      }
      save({ waiting: useTaps.getState().waiting.filter((each) => each !== tap) })
    }
    if (problems.length > 0) throw problems[0]
  })
  // A failure must not stop the next try.
  last = next.catch(() => {})
  return next
}

export const forgetTaps = () => save(NONE)
