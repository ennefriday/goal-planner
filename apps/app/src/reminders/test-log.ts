/** What became of each test reminder, kept on this phone. */
import type { PushItem } from '@goalwren/data'
import { dayOf, reminderId } from '@goalwren/domain'
import {
  forServer,
  type ReminderAction,
  SNOOZE_MINUTES,
  scheduleReminder,
} from '@goalwren/platform/reminders'
import { create } from 'zustand'
import { sendThroughServer } from '../push/saving'
import { readNote, saveNote } from './phone-store'

const KEY = 'goalwren.reminder-tests'
const KEEP = 5

export type TestReminder = {
  id: number
  /** When it is due, as an ISO time. */
  at: string
  exact: boolean
  snoozed?: boolean
  outcome?: { kind: 'done' | 'opened' | 'snooze-failed'; at: string }
}

export const useTestLog = create<{ tests: TestReminder[] }>(() => ({ tests: readNote(KEY, []) }))

function save(tests: TestReminder[]) {
  useTestLog.setState({ tests })
  saveNote(KEY, tests)
}

const change = (id: number, patch: Partial<TestReminder>) =>
  save(useTestLog.getState().tests.map((test) => (test.id === id ? { ...test, ...patch } : test)))

const newTest = (minutes: number, time: (at: Date) => string) => {
  const at = new Date(Date.now() + minutes * 60_000)
  const id = reminderId(crypto.randomUUID())
  return { id, slots: [], title: 'Test reminder', body: `Set for ${time(at)}`, at }
}

const add = ({ id, at }: { id: number; at: Date }, exact: boolean) =>
  save([{ id, at: at.toISOString(), exact }, ...useTestLog.getState().tests].slice(0, KEEP))

export async function sendTest(minutes: number, time: (at: Date) => string) {
  const test = newTest(minutes, time)
  const result = await scheduleReminder(test)
  if (result.ok) add(test, result.exact)
  return result
}

/** The server looks once a minute, so this leaves it one to spare. */
const SERVER_MINUTES = 2

/** Goes to the server and comes back as a push, like the reminders after a week away. */
export async function sendServerTest(time: (at: Date) => string): Promise<{ ok: boolean }> {
  const test = newTest(SERVER_MINUTES, time)
  // The server wants to know what each is about. The phone shows this type at any time, and the app reads it as no slot.
  const about = { type: 'test', day: dayOf(test.at, 'UTC'), time: '00:00' }
  const item = { ...forServer(test, []), slots: [about] } as unknown as PushItem
  const ok = await sendThroughServer(item)
  if (ok) add(test, false)
  return { ok }
}

export async function recordAction({ action, at, ...reminder }: ReminderAction) {
  const test = useTestLog.getState().tests.find((each) => each.id === reminder.id)
  // Android can hand over the same tap twice, and a snoozed reminder has a new time.
  if (!test || test.at !== at.toISOString() || test.outcome?.kind === 'done') return
  const now = new Date()
  if (action !== 'snooze') {
    change(test.id, {
      outcome: { kind: action === 'done' ? 'done' : 'opened', at: now.toISOString() },
    })
    return
  }
  const next = new Date(now.getTime() + SNOOZE_MINUTES * 60_000)
  // Claim the snooze before waiting, so a second copy of the tap is ignored.
  change(test.id, { at: next.toISOString(), snoozed: true, outcome: undefined })
  const result = await scheduleReminder({ ...reminder, at: next })
  if (result.ok) change(test.id, { exact: result.exact })
  else change(test.id, { outcome: { kind: 'snooze-failed', at: now.toISOString() } })
}

export const forgetTests = () => save([])
