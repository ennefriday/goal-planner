import type { CDPSession, Page } from '@playwright/test'
import { WEB_PUSH } from './build'
import { fromHomeScreen } from './phones'
import type { Site } from './site'

type Options = {
  permission?: NotificationPermission
  /** From the home screen. Otherwise in Safari, which has no push. */
  installed?: boolean
  /** The browser knows push at all. */
  hasPush?: boolean
}

/**
 * An iPhone as far as push goes. The browser's own part is made up, because a browser in a test gets no real address,
 * and so is Firebase. Its library, our service worker and the notifications are real.
 */
export async function onIPhone(page: Page, options: Options = {}) {
  const { permission = 'default', installed = true, hasPush = true } = options
  if (installed) await fromHomeScreen(page)
  await page.context().grantPermissions(['notifications'])
  await page.addInitScript(
    (given) => {
      const read = () => localStorage.getItem('iphone.permission') ?? given.permission
      Object.defineProperty(Notification, 'permission', { get: read })
      Notification.requestPermission = async () => {
        const asked = Number(localStorage.getItem('iphone.asked') ?? 0) + 1
        localStorage.setItem('iphone.asked', String(asked))
        // An iPhone ignores the question if no finger was there.
        if (navigator.userActivation.isActive) localStorage.setItem('iphone.permission', 'granted')
        return read() as NotificationPermission
      }
      if (!given.hasPush) Reflect.deleteProperty(window, 'PushManager')
      const subscription = () => {
        const endpoint = localStorage.getItem('iphone.endpoint')
        if (!endpoint) return null
        return {
          endpoint,
          getKey: () => new Uint8Array(16).buffer,
          unsubscribe: async () => {
            localStorage.removeItem('iphone.endpoint')
            return true
          },
        }
      }
      if (!given.hasPush) return
      Object.assign(PushManager.prototype, {
        getSubscription: async () => subscription(),
        subscribe: async () => {
          localStorage.setItem('iphone.endpoint', 'https://web.push.apple.com/one')
          return subscription()
        },
      })
    },
    { permission, hasPush },
  )
}

/** Answers as Firebase does. Gives the requests it got, and the address of this iPhone. Call it after the server in memory is there. */
export async function withFirebase(page: Page) {
  const asked: string[] = []
  // The library makes up its own address, and Firebase says yes to it.
  let address = ''
  const project = `projects/${WEB_PUSH.firebase.projectId}`
  await page.route(/https:\/\/(firebaseinstallations|fcmregistrations)\./, async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') {
      const headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers':
          '*, x-goog-api-key, content-type, x-firebase-client, x-goog-firebase-installations-auth, authorization',
        'access-control-allow-methods': '*',
      }
      return route.fulfill({ status: 204, headers })
    }
    const { hostname } = new URL(request.url())
    asked.push(`${request.method()} ${hostname.split('.')[0]}`)
    const authToken = { token: 'auth', expiresIn: '604800s' }
    address = request.postDataJSON()?.fid ?? address
    const json = hostname.startsWith('firebaseinstallations')
      ? { fid: address, refreshToken: 'refresh', authToken }
      : { name: `${project}/registrations/${address}` }
    return route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } })
  })
  return { asked, address: () => address }
}

/** Lets a push arrive at the service worker, as Apple's server does, also while no page is open. */
export async function pusher(page: Page, site: Site) {
  const session: CDPSession = await page.context().newCDPSession(page)
  const registration = new Promise<string>((done) => {
    session.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const ours = registrations.find(({ scopeURL }) => scopeURL.startsWith(site.url))
      if (ours) done(ours.registrationId)
    })
  })
  await session.send('ServiceWorker.enable')
  const registrationId = await registration
  return (data: object) =>
    session.send('ServiceWorker.deliverPushMessage', {
      origin: site.url,
      registrationId,
      // As Firebase packs it.
      data: JSON.stringify({ data, from: '123456789012', fcmMessageId: crypto.randomUUID() }),
    })
}

export const shown = (page: Page) =>
  page.evaluate(async () => {
    const all = await (await navigator.serviceWorker.ready).getNotifications()
    return all.map(({ title, body }) => `${title}: ${body}`)
  })
