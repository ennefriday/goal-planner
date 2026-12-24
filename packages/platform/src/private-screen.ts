/**
 * Keeps what is on the screen out of Android's list of recent apps, and out of screenshots: Android offers no way
 * to have the first without the second. Does nothing elsewhere.
 */
import { Capacitor } from '@capacitor/core'

export async function keepScreenPrivate(on: boolean): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return
  try {
    const { PrivacyScreen } = await import('@capacitor/privacy-screen')
    if (on) await PrivacyScreen.enable({ android: { dimBackground: true } })
    else await PrivacyScreen.disable()
  } catch (error) {
    console.error('Private screen', error)
  }
}
