/**
 * Leaves with the server what comes after the phone's own seven days, and knows whether it still has the right thing.
 * That knowledge decides where "Reminders are paused" stands. Nothing here ever waits for the network but the saving.
 */
import type { PushItem, PushServer } from '@goalwren/data'
import {
  isCovered,
  isSameList,
  type ReminderFacts,
  type ReminderMoment,
  type SavedList,
} from '@goalwren/domain'
import {
  followPush,
  forgetPush,
  onPushToken,
  registerForPush,
  unregisterFromPush,
} from '@goalwren/platform/push'
import { prepareForPush, reminderAccess } from '@goalwren/platform/reminders'
import { create } from 'zustand'
import { readNote, saveNote } from '../reminders/phone-store'
import { deviceId, forgetDevice } from './device'
import { planForServer, type ServerPlan } from './server-plan'

const KEY = 'goalwren.push'
const HOUR = 60 * 60_000
/** Saved again after this long, also when nothing changed. The server may have lost it, and hears that we are here. */
const LONGEST = 24 * HOUR
/** Signing out waits this long for the server and for Firebase, each. */
const PATIENCE = 3000

type Note = {
  /** What the server took last. */
  saved?: { user: string; token: string; at: number; list: SavedList }
  /** What it will never take, so it isn't sent again. */
  refused?: SavedList
  notBefore?: number
}
const read = () => readNote<Note>(KEY, {})

type Following = { user: string; server: PushServer; onChange: () => void }

/** Between opening the user's data and leaving it. */
let following: Following | undefined
/** From the last time the phone's reminders were planned. */
let latest: ServerPlan | undefined
let saving = false
let shownAfter: string | undefined

/** This phone's address. Undefined until Firebase has given one, and always without Google Play services. */
export const usePushToken = create<{ token?: string }>(() => ({}))
const token = () => usePushToken.getState().token

/** `onChange` plans the phone's reminders again, because the server now has the rest, or could have. */
export function startPush(options: Following): () => void {
  following = options
  shownAfter = undefined
  const stopHearing = onPushToken((token) => {
    if (token === usePushToken.getState().token) return
    usePushToken.setState({ token })
    options.onChange()
  })
  void askForAddress()
  document.addEventListener('visibilitychange', askForAddress)
  return () => {
    stopHearing()
    document.removeEventListener('visibilitychange', askForAddress)
    if (following === options) following = undefined
    latest = undefined
  }
}

/** Firebase hears of this phone once notifications are allowed. Offline it is asked again when the app comes back. */
export async function askForAddress(): Promise<void> {
  if (!following || token() || document.visibilityState !== 'visible') return
  try {
    const isOn = (await reminderAccess()).notifications === 'on'
    // A list that the server already has must be taken back, also when they are no longer allowed.
    if (isOn || savedHere()) await registerForPush()
  } catch (error) {
    console.error('Push', error)
  }
}

const savedHere = () => {
  const { saved } = read()
  if (!following || saved?.user !== following.user) return undefined
  // Firebase no longer knows the old address, so that list reaches nobody.
  return token() && token() !== saved.token ? undefined : saved
}

/** The server's part of the plan. Undefined while the phone is on its own: then it says itself when it is over. */
export async function serverPart(
  facts: ReminderFacts,
  moment: ReminderMoment,
): Promise<ServerPlan | undefined> {
  latest = undefined
  if (!following || !(token() || savedHere())) return undefined
  const access = await reminderAccess()
  const isOn = access.notifications === 'on'
  // Where notifications aren't allowed the list is empty, as with the main switch off.
  const allowed = isOn ? facts : { ...facts, settings: { ...facts.settings, enabled: false } }
  const plan = planForServer(allowed, moment, access.silenced)
  latest = plan
  const saved = savedHere()
  return isOn && saved && isCovered(saved.list, plan.list, plan.until) ? plan : undefined
}

/** Tells the phone from when on it may show what the server sends. Call it after its own reminders are set. */
export async function showServersAfter(until: Date | undefined): Promise<void> {
  if (!following) return
  const wanted = `${following.user} ${until?.getTime()}`
  if (wanted === shownAfter) return
  await followPush(following.user, until ?? null)
  shownAfter = wanted
}

function isDue(now: number, plan: ServerPlan): boolean {
  const { refused, notBefore = 0 } = read()
  // A clock that was set back must not hold it up for long.
  if (now < notBefore && notBefore - now <= HOUR) return false
  if (refused && isSameList(refused, plan.list)) return false
  const saved = savedHere()
  if (!saved || saved.token !== token()) return true
  const age = Math.abs(now - saved.at)
  return age >= HOUR && (age >= LONGEST || !isSameList(saved.list, plan.list))
}

/** For when the app is put away. Saves if anything changed, at most once an hour. Offline it waits for the next time. */
export async function saveForServer(): Promise<void> {
  if (latest && isDue(Date.now(), latest)) await send(latest)
}

/** Sends the list with one more notification, whatever the hour. For the test in Settings. */
export async function sendThroughServer(item: PushItem): Promise<boolean> {
  return latest !== undefined && (await send(latest, [item]))
}

async function send({ items, list }: ServerPlan, more: PushItem[] = []): Promise<boolean> {
  const to = token()
  const mine = following
  if (!mine || !to || saving) return false
  const { user, server, onChange } = mine
  saving = true
  try {
    if (items.length + more.length > 0) await prepareForPush()
    const answer = await server.save(deviceId(), to, [...items, ...more])
    // Someone may have signed out meanwhile.
    if (following !== mine) return false
    const now = Date.now()
    if (answer === 'done') saveNote(KEY, { saved: { user, token: to, at: now, list } })
    else if (answer !== 'failed') {
      const refused = answer === 'refused' && more.length === 0 ? list : undefined
      saveNote(KEY, { ...read(), notBefore: now + HOUR, ...(refused && { refused }) })
    }
    if (answer === 'done') onChange()
    return answer === 'done'
  } catch (error) {
    console.error('Push', error)
    return false
  } finally {
    saving = false
  }
}

/** The first thing when signing out. From here on the phone ignores every push, also offline. */
export async function stopHearing(): Promise<void> {
  following = undefined
  latest = undefined
  shownAfter = undefined
  await forgetPush().catch((error) => console.error('Push', error))
}

/** The rest of it, while the session still exists. What the server can't be told now ends at the next push. */
export async function leavePush(server: PushServer): Promise<void> {
  if (token() || read().saved) await atMost(PATIENCE, server.drop(deviceId()))
  saveNote(KEY, {})
  forgetDevice()
  if (!token()) return
  await atMost(PATIENCE, unregisterFromPush())
  usePushToken.setState({ token: undefined })
}

const atMost = (ms: number, work: Promise<unknown>) =>
  Promise.race([
    work.catch((error) => console.warn('Push', error)),
    new Promise((done) => setTimeout(done, ms)),
  ])
