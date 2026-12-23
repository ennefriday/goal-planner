/**
 * Taps on habit reminders. A tap can arrive before the user's data is open, and Android can hand over the same
 * one again days later, when it rebuilds the app from recent apps. So taps are kept until they are dealt with,
 * and remembered after that.
 */
import type { ReminderSlot, Snooze } from '@goalwren/domain'
import { type ReminderAction, SNOOZE_MINUTES } from '@goalwren/platform/reminders'
import { create } from 'zustand'
import { readNote, saveNote } from './phone-store'

const KEY = 'goalwren.reminder-taps'
const REMEMBERED = 100
/** A little longer than a missed day can still be ticked. */
const KEEP_SNOOZE = 4 * 24 * 60 * 60_000

type Tap = { action: 'done' | 'open'; slot: ReminderSlot }
type SavedSnooze = ReminderSlot & { until: string }
type Taps = {
  waiting: Tap[]
  /** Which reminders were answered. */
  seen: string[]
  snoozes: SavedSnooze[]
}

const NONE: Taps = { waiting: [], seen: [], snoozes: [] }

export const useTaps = create<Taps>(() => ({ ...NONE, ...readNote<Partial<Taps>>(KEY, {}) }))

function save(change: Partial<Taps>) {
  useTaps.setState(change)
  const { waiting, seen, snoozes } = useTaps.getState()
  saveNote(KEY, { waiting, seen, snoozes })
}

export function recordTap({ id, at, slot, action }: ReminderAction) {
  if (!slot) return
  const { waiting, seen, snoozes } = useTaps.getState()
  const mark = `${id} ${at.toISOString()}`
  if (seen.includes(mark)) return
  save({ seen: [...seen, mark].slice(-REMEMBERED) })
  if (action !== 'snooze') {
    save({ waiting: [...waiting, { action, slot }] })
    return
  }
  const now = Date.now()
  const until = new Date(now + SNOOZE_MINUTES * 60_000).toISOString()
  const others = snoozes.filter(
    (each) => !isSame(each, slot) && Date.parse(each.until) > now - KEEP_SNOOZE,
  )
  save({ snoozes: [...others, { ...slot, until }] })
}

const isSame = (a: ReminderSlot, b: ReminderSlot) =>
  a.habitId === b.habitId && a.day === b.day && a.time === b.time

export const currentSnoozes = (): Snooze[] =>
  useTaps.getState().snoozes.map((snooze) => ({ ...snooze, until: new Date(snooze.until) }))

/** Hands over each waiting tap once `handle` is done with it. If that fails, the tap waits for the next try. */
let last: Promise<void> = Promise.resolve()
export function handleTaps(handle: (tap: Tap) => Promise<void>): Promise<void> {
  const next = last.then(async () => {
    for (const tap of useTaps.getState().waiting) {
      await handle(tap)
      save({ waiting: useTaps.getState().waiting.filter((each) => each !== tap) })
    }
  })
  // One at a time, and a failure must not stop the next try.
  last = next.catch(() => {})
  return next
}

export const forgetTaps = () => save(NONE)
