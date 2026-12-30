/**
 * Leaves with the server what comes after the phone's own seven days, and knows whether it still has the right thing.
 * That knowledge decides where "Reminders are paused" stands. Nothing here ever waits for the network but the saving.
 *
 * An iPhone sets none itself, so the server has everything from the first minute on. There the list goes out soon after
 * each change, and not only as the app is put away: a tick has to take its reminder back.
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
  isPushOnly,
  onPushToken,
  registerForPush,
  unregisterFromPush,
} from '@goalwren/platform/push'
import { prepareForPush, reminderAccess } from '@goalwren/platform/reminders'
import { create } from 'zustand'
import { readNote, saveNote } from '../reminders/phone-store'
import { deviceId, forgetDevice } from './device'
import { lately, waitToSave } from './pace'
import { planForServer, type ServerPlan } from './server-plan'

const KEY = 'goalwren.push'
const HOUR = 60 * 60_000
/** Saved again after this long, also when nothing changed. The server may have lost it, and hears that we are here. */
const LONGEST = 24 * HOUR
/** Signing out waits this long for the server and for Firebase, each. */
const PATIENCE = 3000
/** After a save that failed, on an iPhone. */
const AGAIN = 60_000

type Note = {
  /** What the server took last. */
  saved?: { user: string; token: string; at: number; list: SavedList }
  /** What it will never take, so it isn't sent again. */
  refused?: SavedList
  notBefore?: number
  /** When lists were sent in the last hour. Only on an iPhone. */
  sent?: number[]
}
const read = () => readNote<Note>(KEY, {})

type Following = { user: string; server: PushServer; onChange: () => void }

/** Between opening the user's data and leaving it. */
let following: Following | undefined
/** From the last time the phone's reminders were planned. */
let latest: ServerPlan | undefined
let saving = false
let shownAfter: string | undefined
let timer: ReturnType<typeof setTimeout> | undefined
/** On its way through the server, for the test in Settings. A list that is saved meanwhile must not lose it. */
let test: PushItem | undefined

/** This phone's address. Undefined until Firebase has given one, and always without Google Play services. */
export const usePushToken = create<{ token?: string }>(() => ({}))
const token = () => usePushToken.getState().token

/** `onChange` plans the phone's reminders again, because the server now has the rest, or could have. */
export function startPush(options: Following): () => void {
  following = options
  shownAfter = undefined
  // An iPhone keeps its address for good, and without a connection there is no other way to know it.
  if (isPushOnly()) usePushToken.setState({ token: savedHere()?.token })
  const stopHearing = onPushToken((token) => {
    if (token === usePushToken.getState().token) return
    usePushToken.setState({ token })
    options.onChange()
  })
  void askForAddress()
  document.addEventListener('visibilitychange', askForAddress)
  const onOnline = () => {
    void askForAddress()
    options.onChange()
  }
  if (isPushOnly()) addEventListener('online', onOnline)
  return () => {
    stopHearing()
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', askForAddress)
    removeEventListener('online', onOnline)
    if (following === options) following = undefined
    latest = undefined
  }
}

/** Firebase hears of this phone once notifications are allowed. Offline it is asked again when the app comes back. */
export async function askForAddress(): Promise<void> {
  if (!following || document.visibilityState !== 'visible') return
  if (token() && !isPushOnly()) return
  try {
    const isOn = (await reminderAccess()).notifications === 'on'
    // Without permission an iPhone gets no address. Its list is emptied with the one it had.
    if (isPushOnly() && !isOn) return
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
  const plan = planForServer(allowed, moment, access.silenced, { serverOnly: isPushOnly() })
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
  // What is over by now makes no difference to the rest.
  if (isPushOnly()) return age >= LONGEST || !isCovered(saved.list, plan.list, new Date(now))
  return age >= HOUR && (age >= LONGEST || !isSameList(saved.list, plan.list))
}

/** On an iPhone, after each plan. Several changes go together. */
export function saveSoon(): void {
  clearTimeout(timer)
  const now = Date.now()
  if (latest && isDue(now, latest)) {
    timer = setTimeout(saveForServer, waitToSave(read().sent ?? [], now))
  }
}

/** For when the app is put away. Saves if anything changed, at most once an hour. Offline it waits for the next time. */
export async function saveForServer(): Promise<void> {
  clearTimeout(timer)
  if (latest && isDue(Date.now(), latest)) await send(latest)
}

/** Sends the list with one more notification, whatever the hour. For the test in Settings. */
export async function sendThroughServer(item: PushItem): Promise<boolean> {
  test = item
  return latest !== undefined && (await send(latest))
}

async function send({ items, list }: ServerPlan): Promise<boolean> {
  const to = token()
  const mine = following
  if (!mine || !to || saving) return false
  const { user, server, onChange } = mine
  const more = test && Date.parse(test.at) > Date.now() ? [test] : []
  saving = true
  try {
    if (items.length + more.length > 0) await prepareForPush()
    const answer = await server.save(deviceId(), to, [...items, ...more])
    // Someone may have signed out meanwhile.
    if (following !== mine) return false
    const now = Date.now()
    const sent = isPushOnly() && { sent: [...lately(read().sent ?? [], now), now] }
    if (answer === 'done') saveNote(KEY, { saved: { user, token: to, at: now, list }, ...sent })
    else if (answer !== 'failed') {
      const refused = answer === 'refused' && more.length === 0 ? list : undefined
      saveNote(KEY, { ...read(), notBefore: now + HOUR, ...(refused && { refused }) })
    }
    if (answer === 'done') onChange()
    if (answer === 'failed' && isPushOnly()) timer = setTimeout(saveForServer, AGAIN)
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
  test = undefined
  clearTimeout(timer)
  await forgetPush().catch((error) => console.error('Push', error))
}

/** The rest of it, while the session still exists. What the server can't be told now ends at the next push. */
export async function leavePush(server: PushServer): Promise<void> {
  if (token() || read().saved) {
    await atMost(PATIENCE, server.drop(deviceId()))
    await atMost(PATIENCE, unregisterFromPush())
    usePushToken.setState({ token: undefined })
  }
  // Last, so that a sign-out that was cut short still knows that there is something to end.
  saveNote(KEY, {})
  forgetDevice()
}

const atMost = (ms: number, work: Promise<unknown>) =>
  Promise.race([
    work.catch((error) => console.warn('Push', error)),
    new Promise((done) => setTimeout(done, ms)),
  ])
