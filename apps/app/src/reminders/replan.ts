/** Keeps the phone's reminders in step with what is stored. One pass at a time, and quick changes share a pass. */
import {
  isReminderNeeded,
  planReminders,
  type ReminderFacts,
  type ReminderMoment,
} from '@goalwren/domain'
import { isPushOnly } from '@goalwren/platform/push'
import {
  applyReminders,
  askForReminders,
  clearReminders,
  openExactAlarmSettings,
  openNotificationSettings,
  type ReminderAccess,
  reminderAccess,
} from '@goalwren/platform/reminders'
import {
  askForAddress,
  saveForServer,
  saveSoon,
  serverPart,
  showServersAfter,
} from '../push/saving'
import { useLookedAt } from '../review/looked-at'
import { forgetHere } from './here'
import { readNote, saveNote } from './phone-store'
import { currentSnoozes, forgetTaps } from './taps'
import { forgetTests } from './test-log'
import { toReminder } from './words'

const WAIT = 300
const ASKED = 'goalwren.reminders-asked'

/** Between opening the user's data and leaving it. */
let following = false
let facts: ReminderFacts | undefined
/** False on a computer that shouldn't remind. Then there is no plan, and what was set goes. */
let here = true
let timer: ReturnType<typeof setTimeout> | undefined
let passes: Promise<void> = Promise.resolve()

/** Plans again soon, from new facts or the ones it has. The screen never waits for it. */
export function replan(latest = facts, isHere = here) {
  if (!following) return
  facts = latest
  here = isHere
  if (facts) timer ??= setTimeout(replanNow, WAIT)
}

/** Does a waiting pass at once. */
export function replanNow() {
  if (!timer) return
  clearTimeout(timer)
  timer = undefined
  passes = passes.then(pass).catch((error) => console.error('Reminders', error))
}

async function pass() {
  if (!facts) return
  if (!here) return applyReminders([], () => false)
  const current = facts
  const moment: ReminderMoment = {
    now: new Date(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    snoozes: currentSnoozes(),
    reviewed: useLookedAt.getState().start,
  }
  const shared = await serverPart(current, moment)
  if (isPushOnly()) {
    // Whose pushes are shown is settled before there can be any.
    await showServersAfter(undefined)
    saveSoon()
    return applyReminders([], (slots) => isReminderNeeded(current, moment, slots))
  }
  const plan = (shared?.phone ?? planReminders(current, moment)).map((one) => toReminder(one))
  await applyReminders(plan, (slots) => isReminderNeeded(current, moment, slots))
  await showServersAfter(shared?.until)
}

/** The app is about to be put away: does a waiting pass at once, then leaves the later days with the server. */
export function putAway() {
  replanNow()
  // Not one of the passes: those never wait for the network.
  void passes.then(saveForServer).catch((error) => console.error('Push', error))
}

export function startPlanning() {
  following = true
}

/** Plans nothing more until the next start. The reminders already set stay. */
export function stopPlanning() {
  following = false
  facts = undefined
  here = true
  clearTimeout(timer)
  timer = undefined
}

/**
 * For signing out: removes every reminder of this user from the phone, set or on the screen. Nothing is planned
 * again until someone's data opens. Safe to call anywhere, also where reminders don't exist.
 */
export async function removeReminders() {
  stopPlanning()
  await passes
  forgetTaps()
  forgetTests()
  forgetHere()
  await clearReminders().catch((error) => console.error('Reminders', error))
}

export async function allowReminders(): Promise<ReminderAccess> {
  saveNote(ASKED, true)
  const access = await askForReminders()
  void askForAddress()
  replan()
  return access
}

export async function allowExactTime(): Promise<ReminderAccess> {
  const access = await openExactAlarmSettings()
  replan()
  return access
}

/** Windows doesn't say when the choice was made there. Coming back to the app looks again. */
export const allowInWindows = (): Promise<ReminderAccess> => openNotificationSettings()

/**
 * For the forms: call it after something with a time to remind at is saved. The phone asks to allow notifications the
 * first time only. After that, Settings is the place.
 */
export async function offerReminders() {
  // An iPhone only asks after a tap that is about just that.
  if (isPushOnly()) return
  try {
    if (readNote(ASKED, false) || (await reminderAccess()).notifications !== 'ask') return
    await allowReminders()
  } catch (error) {
    console.error('Reminders', error)
  }
}
