import type { Page } from '@playwright/test'
import { onAndroid } from '../phone'

declare global {
  interface Window {
    finger: { right: boolean; asked: number; screenIsPrivate: boolean }
  }
}
type Bridge = {
  PluginHeaders: { name: string; methods: { name: string; rtype: string }[] }[]
  nativePromise: (name: string, method: string, given: unknown) => Promise<unknown>
}

/** The stand-in for Android, with a fingerprint reader and a list of recent apps. */
export async function onPhoneWithFinger(page: Page, { ready = true } = {}) {
  await onAndroid(page)
  await page.addInitScript((ready) => {
    window.finger = { right: true, asked: 0, screenIsPrivate: false }
    const { Capacitor } = window as unknown as { Capacitor: Bridge }
    const header = (name: string, methods: string[]) => ({
      name,
      methods: methods.map((method) => ({ name: method, rtype: 'promise' })),
    })
    Capacitor.PluginHeaders.push(
      header('BiometricAuthNative', ['checkBiometry', 'internalAuthenticate']),
      header('PrivacyScreen', ['enable', 'disable']),
      { name: 'App', methods: [{ name: 'addListener', rtype: 'callback' }] },
    )
    const others = Capacitor.nativePromise
    Capacitor.nativePromise = async (name, method, given) => {
      if (name === 'PrivacyScreen') {
        window.finger.screenIsPrivate = method === 'enable'
        return { success: true }
      }
      if (name !== 'BiometricAuthNative') return others(name, method, given)
      if (method === 'checkBiometry') return { isAvailable: true, strongBiometryIsAvailable: ready }
      window.finger.asked++
      if (!window.finger.right) throw Object.assign(new Error('Cancelled'), { code: 'userCancel' })
      return {}
    }
  }, ready)
}
