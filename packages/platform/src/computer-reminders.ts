/**
 * The Windows half of reminders.ts, and only used there. Windows keeps the reminders and shows them also while Goalwren
 * is closed (`apps/app/src-tauri/reminders`). Here is what each of them says and is about, under a random key. Only the
 * key goes into the address that a click opens. Anyone could open such an address, but a key that isn't in this list
 * does nothing, and signing out empties the list.
 */
import { type ReminderSlot, readSlots } from '@goalwren/domain'
import { Channel, invoke } from '@tauri-apps/api/core'
import type {
  Buttons,
  Reminder,
  ReminderAccess,
  ReminderAction,
  ScheduleOutcome,
} from './reminders'

const KEY = 'goalwren.computer-reminders'
/** Windows takes a notification away after three days. */
const KEEP = 4 * 24 * 60 * 60_000

type Mark = { id: number; key: string }
type Entry = Reminder & { key: string }
type Tap = { action: 'open' | 'done' | 'snooze'; key: string }

function entries(): Entry[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.map((each) => ({ ...each, at: new Date(each.at), slots: readSlots(each.slots) }))
  } catch {
    return []
  }
}
const keep = (list: Entry[]) => localStorage.setItem(KEY, JSON.stringify(list))

const withKey = (reminder: Reminder): Entry => ({
  ...reminder,
  key: crypto.randomUUID().replaceAll('-', ''),
})

/** First the list, so that a click always finds what it is about. Then Windows. */
async function change(list: Entry[], added: Entry[], remove: Mark[], look: Look) {
  const now = Date.now()
  const gone = new Set(remove.map(({ key }) => key))
  keep([...list.filter((e) => !gone.has(e.key) && e.at.getTime() > now - KEEP), ...added])
  if (added.length + remove.length === 0) return
  const set = added.map(({ id, key, title, body, at, slots }) => ({
    ...{ id, key, title, body, at: at.getTime() },
    buttons: look.buttons(slots),
    snooze: look.snooze,
  }))
  await invoke('reminders_change', { set, remove })
}

type Look = { buttons: (slots: readonly ReminderSlot[]) => Buttons; snooze: string }

export async function computerAccess(): Promise<ReminderAccess> {
  const isOn = await invoke<boolean>('reminders_allowed')
  return { supported: true, notifications: isOn ? 'on' : 'off', exact: true, silenced: [] }
}

export async function setOnComputer(reminder: Reminder, look: Look): Promise<ScheduleOutcome> {
  if (!(await invoke<boolean>('reminders_allowed'))) return { ok: false, reason: 'off' }
  const list = entries()
  await change(
    list,
    [withKey(reminder)],
    list.filter(({ id }) => id === reminder.id),
    look,
  )
  return { ok: true, exact: true }
}

export async function applyOnComputer(
  plan: Reminder[],
  isNeeded: (slots: readonly ReminderSlot[]) => boolean,
  look: Look,
) {
  const isOn = await invoke<boolean>('reminders_allowed')
  const { set, shown } = await invoke<{ set: Mark[]; shown: Mark[] }>('reminders_kept')
  // Nothing waits between reading the list and writing it, so a test that is sent meanwhile isn't lost.
  const list = entries()
  const byKey = new Map(list.map((entry) => [entry.key, entry]))
  const wanted = new Map(plan.map((reminder) => [reminder.id, textOf(reminder)]))
  const isTest = ({ slots }: Entry) => slots.length === 0

  const stays = ({ key }: Mark) => {
    const entry = byKey.get(key)
    return entry !== undefined && (isTest(entry) || wanted.get(entry.id) === textOf(entry))
  }
  // What isn't in the list was left by someone who used this computer before.
  const isOver = ({ key }: Mark) => {
    const entry = byKey.get(key)
    return !entry || !(isTest(entry) || isNeeded(entry.slots))
  }
  const there = new Set(set.filter(stays).map(({ id }) => id))
  const added = isOn ? plan.filter(({ id, at }) => at > new Date() && !there.has(id)) : []
  const remove = [...set.filter((mark) => !stays(mark)), ...shown.filter(isOver)]
  await change(list, added.map(withKey), remove, look)
}

const textOf = ({ title, body, at, slots }: Reminder) =>
  JSON.stringify([title, body, at, slots.map(({ type, id, day, time }) => [type, id, day, time])])

export async function clearComputer() {
  // Even if Windows doesn't answer, no click does anything from here on.
  localStorage.removeItem(KEY)
  await invoke('reminders_clear')
}

/** The click that opened the app waits in the native part until someone listens. */
export function onComputerAction(callback: (action: ReminderAction) => void): () => void {
  let listening = true
  const page = new Channel<Tap>((tap) => {
    const entry = entries().find(({ key }) => key === tap.key)
    if (!listening || !entry) return
    const { key: _, ...reminder } = entry
    callback({ ...reminder, action: tap.action })
  })
  invoke('reminders_follow', { page }).catch((error) => console.error('Reminders', error))
  return () => {
    listening = false
  }
}

export const openWindowsSettings = () => invoke<void>('reminders_settings')
