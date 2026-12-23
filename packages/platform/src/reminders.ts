/** The one file that touches notifications. Screens and the app only use what is exported here. */
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const CHANNEL = 'reminders'
const ACTION_TYPE = 'reminder'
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
  id: string
  title: string
  body: string
  at: Date
  /** The habit, task or routine this reminds about. */
  itemId: string
}

export type ScheduleOutcome =
  { ok: true; exact: boolean } | { ok: false; reason: 'unsupported' | 'off' | 'past' | 'failed' }

export type ReminderAction = Reminder & { action: 'done' | 'snooze' | 'open' }

type Extra = { reminderId: string; itemId: string; at: string }

const UNSUPPORTED: ReminderAccess = { supported: false, notifications: 'off', exact: false }

export function remindersSupported() {
  return Capacitor.getPlatform() === 'android'
}

/** Android wants a 32-bit number. The same id always gives the same number (FNV-1a). */
function numberFor(id: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193)
  }
  return hash >>> 1 || 1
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
  await LocalNotifications.registerActionTypes({
    types: [
      {
        id: ACTION_TYPE,
        actions: [
          { id: 'done', title: 'Done' },
          { id: 'snooze', title: `Snooze ${SNOOZE_MINUTES} min` },
        ],
      },
    ],
  })
}

export async function scheduleReminder(reminder: Reminder): Promise<ScheduleOutcome> {
  if (!remindersSupported()) return { ok: false, reason: 'unsupported' }
  const { id, title, body, at, itemId } = reminder
  // The plugin would show a past time at once, so refuse it here. This also catches bad dates.
  if (!(at.getTime() > Date.now())) return { ok: false, reason: 'past' }
  try {
    const access = await reminderAccess()
    if (access.notifications !== 'on') return { ok: false, reason: 'off' }
    await prepare()
    const extra: Extra = { reminderId: id, itemId, at: at.toISOString() }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: numberFor(id),
          title,
          body,
          channelId: CHANNEL,
          actionTypeId: ACTION_TYPE,
          extra,
          schedule: { at, allowWhileIdle: true },
          // Asking for exact time without the permission would open phone settings by surprise.
          isExactNotification: access.exact,
        },
      ],
    })
    return { ok: true, exact: access.exact }
  } catch (error) {
    console.error('Reminders', error)
    return { ok: false, reason: 'failed' }
  }
}

export async function cancelReminder(id: string) {
  if (!remindersSupported()) return
  await LocalNotifications.cancel({ notifications: [{ id: numberFor(id) }] })
}

function readExtra(extra: unknown): Extra | undefined {
  const value = extra as Partial<Extra> | undefined
  if (typeof value?.reminderId !== 'string') return undefined
  if (typeof value.itemId !== 'string' || typeof value.at !== 'string') return undefined
  return value as Extra
}

function toReminder(source: {
  title: string
  body: string
  extra?: unknown
}): Reminder | undefined {
  const extra = readExtra(source.extra)
  if (!extra) return undefined
  const { title, body } = source
  return { id: extra.reminderId, itemId: extra.itemId, at: new Date(extra.at), title, body }
}

/** Reminders still to come. The plugin's own list also keeps ones that have already fired. */
export async function pendingReminders(): Promise<Reminder[]> {
  if (!remindersSupported()) return []
  const { notifications } = await LocalNotifications.getPending()
  return notifications
    .map(toReminder)
    .filter((reminder) => reminder !== undefined)
    .filter((reminder) => reminder.at.getTime() > Date.now())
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
