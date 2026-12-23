/** What became of each test reminder, kept on this phone. */
import {
  onReminderAction,
  type ReminderAction,
  SNOOZE_MINUTES,
  scheduleReminder,
} from '@goalwren/platform/reminders'
import { create } from 'zustand'

const KEY = 'goalwren.reminder-tests'
const KEEP = 5

export type TestReminder = {
  id: string
  /** When it is due, as an ISO time. */
  at: string
  exact: boolean
  snoozed?: boolean
  outcome?: { kind: 'done' | 'opened' | 'snooze-failed'; at: string }
}

function read(): TestReminder[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export const useTestLog = create<{ tests: TestReminder[] }>(() => ({ tests: read() }))

function save(tests: TestReminder[]) {
  useTestLog.setState({ tests })
  try {
    localStorage.setItem(KEY, JSON.stringify(tests))
  } catch {
    // Storage is blocked. The list still works until the app closes.
  }
}

const change = (id: string, patch: Partial<TestReminder>) =>
  save(useTestLog.getState().tests.map((test) => (test.id === id ? { ...test, ...patch } : test)))

export async function sendTest(minutes: number, time: (at: Date) => string) {
  const id = crypto.randomUUID()
  const at = new Date(Date.now() + minutes * 60_000)
  const result = await scheduleReminder({
    id,
    itemId: 'test',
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

/** Run once as the app starts, so a tap that opened the app is not lost. */
export function startReminderTests() {
  onReminderAction((action) => {
    recordAction(action).catch((error) => console.error('Reminders', error))
  })
}
