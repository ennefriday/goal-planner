/**
 * Reminders on an iPhone, for push.ts and reminders.ts. It can't set its own, so the server sends all of them. It takes
 * the web version on the home screen: Safari itself has no push there.
 *
 * Firebase's library is only fetched once notifications are allowed. It gets this browser an address. What arrives is
 * shown by our own service worker (apps/app/web/worker).
 */
import { browser } from './browser'
import { WEB_PUSH } from './config'
import { type PushedReminder, readPushNote, savePushNote, takePushNote } from './push-notes'

/**
 * - `ready`
 * - `browser`  it works once Goalwren is on the home screen
 * - `old`      this iPhone needs iOS 16.4
 * - `none`     not an iPhone, or push isn't set up yet
 */
export type WebPush = 'ready' | 'browser' | 'old' | 'none'

let known: WebPush | undefined

/** What push can do here. It doesn't change while a page is open. */
export function webPush(): WebPush {
  known ??= look()
  return known
}

function look(): WebPush {
  if (import.meta.env.MODE !== 'web' || !WEB_PUSH) return 'none'
  const { phone, installed } = browser()
  if (phone !== 'iphone') return 'none'
  if (!installed) return 'browser'
  return 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator
    ? 'ready'
    : 'old'
}

const DAY = 24 * 60 * 60_000
/** Where Firebase's library remembers that it has told its server about this browser. */
const FIREBASE_MEMORY = 'firebase-messaging-database'

const library = async () => {
  // Said this way, the builds for Android and Windows leave the library out.
  if (import.meta.env.MODE !== 'web' || !WEB_PUSH) throw new Error('Push is not set up')
  const [{ getApps, initializeApp }, messaging, installations] = await Promise.all([
    import('@firebase/app'),
    import('@firebase/messaging'),
    import('@firebase/installations'),
  ])
  const app =
    getApps()[0] ?? initializeApp(WEB_PUSH.firebase, { automaticDataCollectionEnabled: false })
  return { app, messaging, installations, certificate: WEB_PUSH.certificate }
}

let address: Promise<string> | undefined

/** Asks Firebase for this browser's address, once in a visit. Only call it when notifications are allowed. */
export function webAddress(): Promise<string> {
  address ??= register().catch((error) => {
    address = undefined
    throw error
  })
  return address
}

async function register(): Promise<string> {
  const { app, messaging, certificate } = await library()
  const registration = await navigator.serviceWorker.ready
  const endpoint = async () => (await registration.pushManager.getSubscription())?.endpoint ?? ''
  const last = await readPushNote('address')
  // The library tells its server once a week, and doesn't notice a new subscription in between. Until then no reminder
  // would arrive.
  if (!last || last.endpoint !== (await endpoint()) || Date.now() - last.at > DAY) {
    await new Promise((done) => {
      const request = indexedDB.deleteDatabase(FIREBASE_MEMORY)
      request.onsuccess = request.onerror = request.onblocked = done
    })
  }
  const service = messaging.getMessaging(app)
  const id = new Promise<string>((done) => messaging.onRegistered(service, done))
  await messaging.register(service, {
    vapidKey: certificate,
    serviceWorkerRegistration: registration,
  })
  await savePushNote('address', { endpoint: await endpoint(), at: Date.now() })
  return id
}

/** Nothing arrives any more. The first part works without a connection. */
export async function leaveWebPush(): Promise<void> {
  address = undefined
  await takePushNote('address')
  const registration = await navigator.serviceWorker.ready
  await (await registration.pushManager.getSubscription())?.unsubscribe()
  const { app, installations } = await library()
  await installations.deleteInstallations(installations.getInstallations(app))
}

/** Hears what was tapped, also when that opened the app. Returns a function that stops. */
export function onWebTap(callback: (tap: PushedReminder) => void): () => void {
  const look = () => {
    if (document.visibilityState !== 'visible') return
    takePushNote('taps').then(
      (taps) => taps?.forEach(callback),
      (error) => console.error('Reminders', error),
    )
  }
  look()
  // An iPhone may have put the app to sleep, and then it hears of the tap only as it comes back.
  document.addEventListener('visibilitychange', look)
  navigator.serviceWorker.addEventListener('message', look)
  return () => {
    document.removeEventListener('visibilitychange', look)
    navigator.serviceWorker.removeEventListener('message', look)
  }
}

/** What is on the screen now. */
export const shownNotifications = async (): Promise<Notification[]> =>
  (await navigator.serviceWorker.ready).getNotifications()
