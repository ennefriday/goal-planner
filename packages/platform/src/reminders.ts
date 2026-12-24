/** The one file that touches notifications. Screens and the app only use what is exported here. */
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { ReminderSlot } from '@goalwren/domain'

const CHANNEL = 'reminders'
/** The buttons for one habit, and for a routine or the general reminder. Those stand for several, so no Done. */
const ONE = 'reminder'
const SEVERAL = 'reminder-several'
/** Android's IMPORTANCE_HIGH: makes a sound and drops down over the screen. */
const HIGH = 4

export const SNOOZE_MINUTES = 10

export type ReminderAccess = {
  supported: boolean
  /** `ask`: the phone can still show its question. `off`: only phone settings can turn it on. */
  notifications: 'on' | 'ask' | 'off'
  /** Without this, reminders still arrive but may be late. */
  exact: boolean
}

export type Reminder = {
  /** A positive 32-bit number. Scheduling the same one again replaces it. */
  id: number
  title: string
  body: string
  at: Date
  /** What it reminds about. Null for the test in Settings. */
  slot: ReminderSlot | null
}

export type ScheduleOutcome =
  { ok: true; exact: boolean } | { ok: false; reason: 'unsupported' | 'off' | 'past' | 'failed' }

export type ReminderAction = Reminder & { action: 'done' | 'snooze' | 'open' }

type Extra = { at: string; slot: ReminderSlot | null; exact: boolean }

const UNSUPPORTED: ReminderAccess = { supported: false, notifications: 'off', exact: false }

export function remindersSupported() {
  return Capacitor.getPlatform() === 'android'
}

export async function reminderAccess(): Promise<ReminderAccess> {
  if (!remindersSupported()) return UNSUPPORTED
  const [{ display }, { exact_alarm }, { channels }] = await Promise.all([
    LocalNotifications.checkPermissions(),
    LocalNotifications.checkExactNotificationSetting(),
    LocalNotifications.listChannels(),
  ])
  // The user can switch off just this channel, which silences every reminder.
  const muted = channels.some((channel) => channel.id === CHANNEL && channel.importance === 0)
  const notifications = muted || display === 'denied' ? 'off' : display === 'granted' ? 'on' : 'ask'
  return { supported: true, notifications, exact: exact_alarm === 'granted' }
}

export async function askForReminders() {
  if (remindersSupported()) await LocalNotifications.requestPermissions()
  return reminderAccess()
}

/** Opens the phone's "Alarms & reminders" screen and reports what the user left it as. */
export async function openExactAlarmSettings() {
  if (remindersSupported()) await LocalNotifications.changeExactNotificationSetting()
  return reminderAccess()
}

/** Safe to repeat: scheduling an id again replaces it. */
async function prepare() {
  await LocalNotifications.createChannel({
    id: CHANNEL,
    name: 'Reminders',
    importance: HIGH,
    vibration: true,
  })
  const snooze = { id: 'snooze', title: `Snooze ${SNOOZE_MINUTES} min` }
  await LocalNotifications.registerActionTypes({
    types: [
      { id: ONE, actions: [{ id: 'done', title: 'Done' }, snooze] },
      { id: SEVERAL, actions: [snooze] },
    ],
  })
}

async function send(reminders: Reminder[], exact: boolean) {
  await prepare()
  await LocalNotifications.schedule({
    notifications: reminders.map(({ id, title, body, at, slot }) => ({
      id,
      title,
      body,
      channelId: CHANNEL,
      actionTypeId: slot?.habitId === null ? SEVERAL : ONE,
      extra: { at: at.toISOString(), slot, exact } satisfies Extra,
      schedule: { at, allowWhileIdle: true },
      // Asking for exact time without the permission would open phone settings by surprise.
      isExactNotification: exact,
    })),
  })
}

export async function scheduleReminder(reminder: Reminder): Promise<ScheduleOutcome> {
  if (!remindersSupported()) return { ok: false, reason: 'unsupported' }
  // The plugin would show a past time at once, so refuse it here. This also catches bad dates.
  if (!(reminder.at.getTime() > Date.now())) return { ok: false, reason: 'past' }
  try {
    const access = await reminderAccess()
    if (access.notifications !== 'on') return { ok: false, reason: 'off' }
    await send([reminder], access.exact)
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
 * Makes the phone's reminders match the plan, changing only what differs. Reminders on the screen that
 * `isNeeded` no longer wants are taken away. The test reminder is left alone.
 */
export async function applyReminders(plan: Reminder[], isNeeded: (slot: ReminderSlot) => boolean) {
  if (!remindersSupported()) return
  // The plugin's list also holds reminders that have come and were not swiped away.
  const { notifications } = await LocalNotifications.getPending()
  const known = notifications.flatMap((notification) => {
    const reminder = toReminder(notification)
    return reminder?.slot ? [{ ...reminder, exact: notification.extra.exact }] : []
  })
  const now = new Date()
  const wanted = new Set(plan.map((reminder) => reminder.id))
  const dropped = known.filter(({ id, at }) => at > now && !wanted.has(id))
  const answered = known.filter(({ at, slot }) => at <= now && slot && !isNeeded(slot))
  // An inexact alarm may still be on its way after its time, so the answered ones are cancelled as well.
  const cancelled = [...dropped, ...answered].map(({ id }) => ({ id }))
  if (cancelled.length > 0) await LocalNotifications.cancel({ notifications: cancelled })
  if (answered.length > 0) {
    await LocalNotifications.removeDeliveredNotificationsById({ ids: answered.map(({ id }) => id) })
  }

  const access = await reminderAccess()
  if (access.notifications !== 'on') return
  const before = new Map(known.map(({ exact, ...reminder }) => [reminder.id, { reminder, exact }]))
  const isSet = (reminder: Reminder) => {
    const old = before.get(reminder.id)
    return setSinceStart && old?.exact === access.exact && textOf(old.reminder) === textOf(reminder)
  }
  const changed = plan.filter((reminder) => reminder.at > new Date() && !isSet(reminder))
  if (changed.length > 0) await send(changed, access.exact)
  setSinceStart = true
}

/** For comparing: everything the user can notice, and the slot in a fixed order. */
const textOf = ({ title, body, at, slot }: Reminder) =>
  JSON.stringify([title, body, at, slot?.habitId, slot?.routineId, slot?.day, slot?.time])

/** Removes every reminder, set or on the screen. For signing out. */
export async function clearReminders() {
  if (!remindersSupported()) return
  await LocalNotifications.cancelAll()
  await LocalNotifications.removeAllDeliveredNotifications()
}

function toReminder(source: {
  id: number
  title: string
  body: string
  extra?: unknown
}): Reminder | undefined {
  const { at, slot = null } = (source.extra ?? {}) as Partial<Extra>
  if (typeof at !== 'string') return undefined
  const { id, title, body } = source
  return { id, title, body, at: new Date(at), slot }
}

/**
 * Hears taps on a reminder or its buttons. Every tap opens the app. Call this as the app starts:
 * a tap that opened a closed app is held until someone listens. Returns a function that stops.
 */
export function onReminderAction(callback: (action: ReminderAction) => void): () => void {
  if (!remindersSupported()) return () => {}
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
