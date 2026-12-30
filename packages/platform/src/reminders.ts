/** The one file that touches notifications. Screens and the app only use what is exported here. */
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import {
  NOTIFY_TYPES,
  type NotifyType,
  notifyTypeOf,
  type ReminderSlot,
  readSlots,
} from '@goalwren/domain'
import {
  applyOnComputer,
  clearComputer,
  computerAccess,
  onComputerAction,
  openWindowsSettings,
  setOnComputer,
} from './computer-reminders'
import { platform } from './device'
import type { PushedReminder } from './push-notes'
import { onWebTap, shownNotifications, webPush } from './web-push'

/** What Android's settings list, each with its own switch and sound. An id must never change, or the choice is lost. */
const CHANNELS: Record<NotifyType, { id: string; name: string }> = {
  habits: { id: 'reminders', name: 'Habits and routines' },
  tasks: { id: 'tasks', name: 'Tasks' },
  morning: { id: 'morning', name: 'Morning' },
  deadlines: { id: 'deadlines', name: 'Deadlines' },
  evening: { id: 'evening', name: 'Evening check-in' },
  review: { id: 'review', name: 'Weekly review' },
}
/** The buttons for one habit or task, and for what stands for several things or opens a screen. That has no Done. */
const ONE = 'reminder'
const SEVERAL = 'reminder-several'
/** Android's IMPORTANCE_HIGH: makes a sound and drops down over the screen. */
const HIGH = 4

export const SNOOZE_MINUTES = 10
const SNOOZE = `Snooze ${SNOOZE_MINUTES} min`

export type ReminderAccess = {
  supported: boolean
  /** `ask`: the phone can still show its question. `off`: only phone settings can turn it on. */
  notifications: 'on' | 'ask' | 'off'
  /** Without this, reminders still arrive but may be late. */
  exact: boolean
  /** The types whose own switch is off in the phone's settings. */
  silenced: NotifyType[]
}

export type Reminder = {
  /** A positive 32-bit number. Scheduling the same one again replaces it. */
  id: number
  title: string
  body: string
  at: Date
  /** What it reminds about. Nothing for the test in Settings. */
  slots: readonly ReminderSlot[]
}

export type ScheduleOutcome =
  { ok: true; exact: boolean } | { ok: false; reason: 'unsupported' | 'off' | 'past' | 'failed' }

export type ReminderAction = Reminder & { action: 'done' | 'snooze' | 'open' }

type Extra = { at: string; slots: readonly ReminderSlot[]; exact: boolean; channel: string }

const UNSUPPORTED: ReminderAccess = {
  supported: false,
  notifications: 'off',
  exact: false,
  silenced: [],
}

const onPhone = () => Capacitor.getPlatform() === 'android'
const onComputer = () => platform() === 'windows'
/** An iPhone. The server sends its reminders, so nothing is ever set here. */
const onIPhone = () => webPush() === 'ready'

/** Does this device remind? A phone or computer by itself, also offline, and an iPhone through the server. */
export const remindersSupported = (): boolean => onPhone() || onComputer() || onIPhone()

const WEB_ACCESS = { granted: 'on', default: 'ask', denied: 'off' } as const

export async function reminderAccess(): Promise<ReminderAccess> {
  if (onIPhone()) {
    const notifications = WEB_ACCESS[Notification.permission]
    return { supported: true, notifications, exact: true, silenced: [] }
  }
  if (onComputer()) return computerAccess()
  if (!onPhone()) return UNSUPPORTED
  const [{ display }, { exact_alarm }, { channels }] = await Promise.all([
    LocalNotifications.checkPermissions(),
    LocalNotifications.checkExactNotificationSetting(),
    LocalNotifications.listChannels(),
  ])
  const muted = new Set(channels.flatMap(({ id, importance }) => (importance === 0 ? [id] : [])))
  const silenced = NOTIFY_TYPES.filter((type) => muted.has(CHANNELS[type].id))
  const isOff = display === 'denied' || silenced.length === NOTIFY_TYPES.length
  const notifications = isOff ? 'off' : display === 'granted' ? 'on' : 'ask'
  return { supported: true, notifications, exact: exact_alarm === 'granted', silenced }
}

/** On an iPhone, call it from a tap and before waiting for anything, or it doesn't ask. */
export async function askForReminders() {
  if (onIPhone()) await Notification.requestPermission()
  if (onPhone()) await LocalNotifications.requestPermissions()
  return reminderAccess()
}

/** Opens the phone's "Alarms & reminders" screen and reports what the user left it as. */
export async function openExactAlarmSettings() {
  if (onPhone()) await LocalNotifications.changeExactNotificationSetting()
  return reminderAccess()
}

/** Opens the page of Windows' settings where Goalwren can be allowed again. */
export async function openNotificationSettings() {
  if (onComputer()) await openWindowsSettings()
  return reminderAccess()
}

/** Safe to repeat: scheduling an id again replaces it. */
async function prepare() {
  for (const type of NOTIFY_TYPES) {
    await LocalNotifications.createChannel({ ...CHANNELS[type], importance: HIGH, vibration: true })
  }
  const snooze = { id: 'snooze', title: SNOOZE }
  await LocalNotifications.registerActionTypes({
    types: [
      { id: ONE, actions: [{ id: 'done', title: 'Done' }, snooze] },
      { id: SEVERAL, actions: [snooze] },
    ],
  })
}

/**
 * One that stands for several types goes where it is still heard. The test, and the last one before the reminders stop,
 * are about all of them.
 */
function channelOf({ slots }: Reminder, silenced: readonly NotifyType[]): string {
  const own = slots.flatMap((slot) => notifyTypeOf(slot) ?? [])
  const types = own.length > 0 ? own : NOTIFY_TYPES
  const type = types.find((each) => !silenced.includes(each)) ?? types[0] ?? 'habits'
  return CHANNELS[type].id
}

export type Buttons = 'one' | 'several' | 'none'

/** Done and Snooze for one thing that can be ticked, and for the test. */
function buttonsFor([first, ...others]: readonly ReminderSlot[]): Buttons {
  if (!first) return 'one'
  if (first.type === 'paused') return 'none'
  return others.length === 0 && canBeDone(first) ? 'one' : 'several'
}

const ACTIONS = { one: ONE, several: SEVERAL, none: undefined }
const buttonsOf = ({ slots }: Reminder): string | undefined => ACTIONS[buttonsFor(slots)]

const ON_COMPUTER = { buttons: buttonsFor, snooze: SNOOZE }

/** Can it be ticked from its notification? */
export const canBeDone = ({ type }: ReminderSlot): boolean => type === 'habit' || type === 'task'

/** The same reminder for the server's list. A push looks as if the phone had set it itself. */
export function forServer(reminder: Reminder, silenced: readonly NotifyType[]) {
  const { id, title, body, at, slots } = reminder
  const buttons = buttonsOf(reminder)
  return {
    id,
    at: at.toISOString(),
    title,
    body,
    category: channelOf(reminder, silenced),
    ...(buttons && { buttons }),
    slots,
  }
}

/** The channels and buttons have to be on the phone before a push that uses them. */
export async function prepareForPush(): Promise<void> {
  if (onPhone()) await prepare()
}

async function send(reminders: Reminder[], { exact, silenced }: ReminderAccess) {
  await prepare()
  await LocalNotifications.schedule({
    notifications: reminders.map((reminder) => {
      const { id, title, body, at, slots } = reminder
      const channel = channelOf(reminder, silenced)
      return {
        id,
        title,
        body,
        // Without this, Android cuts the text off after one line, also when the user opens it up.
        largeBody: body,
        channelId: channel,
        actionTypeId: buttonsOf(reminder),
        extra: { at: at.toISOString(), slots, exact, channel } satisfies Extra,
        schedule: { at, allowWhileIdle: true },
        // Asking for exact time without the permission would open phone settings by surprise.
        isExactNotification: exact,
      }
    }),
  })
}

export async function scheduleReminder(reminder: Reminder): Promise<ScheduleOutcome> {
  if (!onPhone() && !onComputer()) return { ok: false, reason: 'unsupported' }
  // The plugin would show a past time at once, so refuse it here. This also catches bad dates.
  if (!(reminder.at.getTime() > Date.now())) return { ok: false, reason: 'past' }
  try {
    if (onComputer()) return await setOnComputer(reminder, ON_COMPUTER)
    const access = await reminderAccess()
    if (access.notifications !== 'on') return { ok: false, reason: 'off' }
    await send([reminder], access)
    return { ok: true, exact: access.exact }
  } catch (error) {
    console.error('Reminders', error)
    return { ok: false, reason: 'failed' }
  }
}

/**
 * Android can lose alarms without the app hearing of it, and a set alarm keeps the look it had in the app version
 * that set it. So the first time after the app starts, every reminder is set again.
 */
let setSinceStart = false

/**
 * Makes this device's reminders match the plan, changing only what differs. Reminders on the screen that
 * `isNeeded` no longer wants are taken away. The test reminder is left alone.
 */
export async function applyReminders(
  plan: Reminder[],
  isNeeded: (slots: readonly ReminderSlot[]) => boolean,
) {
  if (onIPhone()) {
    for (const shown of await shownNotifications()) {
      const slots = readSlots((shown.data as PushedReminder | null)?.slots)
      if (slots.length > 0 && !isNeeded(slots)) shown.close()
    }
  }
  if (onComputer()) return applyOnComputer(plan, isNeeded, ON_COMPUTER)
  if (!onPhone()) return
  // The plugin's list also holds reminders that have come and were not swiped away.
  const { notifications } = await LocalNotifications.getPending()
  const known = notifications.flatMap((notification) => {
    const reminder = toReminder(notification)
    if (!reminder || reminder.slots.length === 0) return []
    const { exact, channel } = notification.extra as Partial<Extra>
    return [{ reminder, exact, channel }]
  })
  const now = new Date()
  const wanted = new Set(plan.map((reminder) => reminder.id))
  const reminders = known.map(({ reminder }) => reminder)
  const dropped = reminders.filter(({ id, at }) => at > now && !wanted.has(id))
  const answered = reminders.filter(({ at, slots }) => at <= now && !isNeeded(slots))
  // An inexact alarm may still be on its way after its time, so the answered ones are cancelled as well.
  const cancelled = [...dropped, ...answered].map(({ id }) => ({ id }))
  if (cancelled.length > 0) await LocalNotifications.cancel({ notifications: cancelled })
  if (answered.length > 0) {
    await LocalNotifications.removeDeliveredNotificationsById({ ids: answered.map(({ id }) => id) })
  }

  const access = await reminderAccess()
  if (access.notifications !== 'on') return
  const before = new Map(known.map((each) => [each.reminder.id, each]))
  const isSet = (reminder: Reminder) => {
    const old = before.get(reminder.id)
    return (
      setSinceStart &&
      old?.exact === access.exact &&
      old.channel === channelOf(reminder, access.silenced) &&
      textOf(old.reminder) === textOf(reminder)
    )
  }
  const changed = plan.filter((reminder) => reminder.at > new Date() && !isSet(reminder))
  if (changed.length > 0) await send(changed, access)
  setSinceStart = true
}

/** For comparing: everything the user can notice, and the slots in a fixed order. */
const textOf = ({ title, body, at, slots }: Reminder) =>
  JSON.stringify([title, body, at, slots.map(({ type, id, day, time }) => [type, id, day, time])])

/** Removes every reminder, set or on the screen. For signing out. */
export async function clearReminders() {
  if (onIPhone()) for (const shown of await shownNotifications()) shown.close()
  if (onComputer()) return clearComputer()
  if (!onPhone()) return
  await LocalNotifications.cancelAll()
  await LocalNotifications.removeAllDeliveredNotifications()
}

function toReminder(source: {
  id: number
  title: string
  body: string
  extra?: unknown
}): Reminder | undefined {
  // Older versions of the app kept one `slot`.
  const { at, slots, slot } = (source.extra ?? {}) as Partial<Extra> & { slot?: unknown }
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return undefined
  const { id, title, body } = source
  return { id, title, body, at: new Date(at), slots: readSlots(slots ?? slot) }
}

/**
 * Hears taps on a reminder or its buttons. Every tap opens the app. Call this as the app starts:
 * a tap that opened a closed app is held until someone listens. Returns a function that stops.
 */
export function onReminderAction(callback: (action: ReminderAction) => void): () => void {
  if (onIPhone()) {
    return onWebTap(({ at, slots, ...tap }) =>
      callback({ ...tap, at: new Date(at), slots: readSlots(slots), action: 'open' }),
    )
  }
  if (onComputer()) return onComputerAction(callback)
  if (!onPhone()) return () => {}
  const listener = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    ({ actionId, notification }) => {
      const reminder = toReminder(notification)
      if (!reminder) return
      const action = actionId === 'done' || actionId === 'snooze' ? actionId : 'open'
      callback({ ...reminder, action })
    },
  )
  return () => {
    listener.then((handle) => handle.remove()).catch((error) => console.error('Reminders', error))
  }
}
