/**
 * The one file for push, on Android only. It is our own small plugin, in apps/app/android. What arrives is shown by the
 * native service there, also while the app is closed, so nothing of it passes through here.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

interface PushPlugin {
  /** Asks Firebase to reach this phone. The address comes to `token`. Fails without Google Play services. */
  register(): Promise<void>
  /** Firebase forgets this phone. */
  unregister(): Promise<void>
  /** From now on pushes for this account are heard, and those planned for after `after` are shown. */
  follow(options: { user: string; after?: number }): Promise<void>
  /** From now on every push is ignored. */
  forget(): Promise<void>
  addListener(
    event: 'token',
    callback: (data: { token: string }) => void,
  ): Promise<{ remove: () => Promise<void> }>
}

const Push = registerPlugin<PushPlugin>('Push')

export const pushSupported = (): boolean =>
  Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('Push')

/** The callback may come again whenever Firebase gives this phone a new address. Returns a function that stops. */
export function onPushToken(callback: (token: string) => void): () => void {
  if (!pushSupported()) return () => {}
  const listener = Push.addListener('token', ({ token }) => callback(token))
  return () => {
    listener.then((handle) => handle.remove()).catch((error) => console.error('Push', error))
  }
}

/** Asks for this phone's address. False when it can't have one now, such as without Google Play services. */
export async function registerForPush(): Promise<boolean> {
  if (!pushSupported()) return false
  try {
    await Push.register()
    return true
  } catch (error) {
    console.warn('Push', error)
    return false
  }
}

/**
 * Whose pushes this phone hears. What the server planned for a moment after `showAfter` is shown. Without it nothing
 * is, because the phone sets everything itself or the server's list is out of date. What was done elsewhere is always
 * taken away.
 */
export async function followPush(user: string, showAfter: Date | null): Promise<void> {
  if (!pushSupported()) return
  await Push.follow({ user, ...(showAfter && { after: showAfter.getTime() }) })
}

/** For signing out. Works at once and offline: whatever still arrives is ignored. */
export async function forgetPush(): Promise<void> {
  if (pushSupported()) await Push.forget()
}

/** Gives the address back. Without a connection the native service does it when the next push arrives. */
export async function unregisterFromPush(): Promise<void> {
  if (pushSupported()) await Push.unregister()
}
