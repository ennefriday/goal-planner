import {
  addTap,
  type PushedReminder,
  readPushNote,
} from '../../../../packages/platform/src/push-notes'

/** The first version of the messages. What they hold is in apps/worker/README.md. */
interface Message {
  v?: string
  kind?: string
  user?: string
  id?: string
  at?: string
  title?: string
  body?: string
  slots?: string
}

/** Shows the reminders that the server sends, also while the app is closed, and passes on what was tapped. */
export function showPushes(self: ServiceWorkerGlobalScope) {
  self.addEventListener('push', (event) => event.waitUntil(show(event)))
  self.addEventListener('notificationclick', (event) => {
    event.notification.close()
    event.waitUntil(open(event.notification.data))
  })

  /** An iPhone takes push away from an app that shows nothing for one. So there is always something. */
  async function show({ data }: PushEvent): Promise<void> {
    const all = read(data)
    const user = await readPushNote('user').catch(() => all.user)
    if (!user && all.user) return leave()
    // What is for the one who was here before says nothing.
    const message = user === all.user ? all : {}
    const { id, title, body = '', at = new Date().toISOString() } = message
    const reminder = { id: Number(id) || 1, title, body, at, slots: list(message.slots) }
    await self.registration.showNotification(title || 'Goalwren', {
      body: title ? body : 'Open Goalwren to see what’s new.',
      // The same one again takes the place of the first.
      tag: String(reminder.id),
      icon: '/icons/192.png',
      dir: 'auto',
      data: reminder,
    })
  }

  /** It is for someone who signed out without a connection. Their reminders say what they do, so none may show. */
  async function leave(): Promise<void> {
    const subscription = await self.registration.pushManager.getSubscription()
    await subscription?.unsubscribe()
  }

  /** The app reads the tap when it is ready for it. An iPhone doesn't always open the address that it is given. */
  async function open(reminder: PushedReminder | null): Promise<void> {
    if (reminder?.id) await addTap(reminder)
    const pages = await self.clients.matchAll({ type: 'window' })
    const page = pages.find(({ visibilityState }) => visibilityState === 'visible') ?? pages[0]
    if (!page) return void (await self.clients.openWindow('/'))
    page.postMessage('tap')
    await page.focus()
  }
}

/** Firebase puts the message in `data`. */
function read(data: PushMessageData | null): Message {
  try {
    return data?.json().data ?? {}
  } catch {
    return {}
  }
}

function list(slots = '[]'): unknown {
  try {
    return JSON.parse(slots)
  } catch {
    return []
  }
}
