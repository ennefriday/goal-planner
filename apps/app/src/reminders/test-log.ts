/** What became of each test reminder, kept on this phone. */
import { reminderId } from '@goalwren/domain'
import {
  type ReminderAction,
  SNOOZE_MINUTES,
  scheduleReminder,
} from '@goalwren/platform/reminders'
import { create } from 'zustand'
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

export async function sendTest(minutes: number, time: (at: Date) => string) {
  const id = reminderId(crypto.randomUUID())
  const at = new Date(Date.now() + minutes * 60_000)
  const result = await scheduleReminder({
    id,
    slot: null,
    title: 'Test reminder',
    body: `Set for ${time(at)}`,
    at,
  })
  if (result.ok) {
    const added = { id, at: at.toISOString(), exact: result.exact }
    save([added, ...useTestLog.getState().tests].slice(0, KEEP))
  }
  return result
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
