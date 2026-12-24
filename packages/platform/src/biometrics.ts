/**
 * The fingerprint reader. Only on Android, and only sensors that Android itself calls strong: a face check that a
 * photo can pass is not good enough to stand in for a PIN.
 */
import { Capacitor } from '@capacitor/core'

/** False in an app that was built without the plugin, which would otherwise call itself for ever. */
const isThere = () =>
  Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('BiometricAuthNative')

const load = () => import('@aparajita/capacitor-biometric-auth')

/** Can this phone check a fingerprint now? False too when none is set up in the phone's settings. */
export async function fingerprintReady(): Promise<boolean> {
  if (!isThere()) return false
  try {
    const { BiometricAuth } = await load()
    return (await BiometricAuth.checkBiometry()).strongBiometryIsAvailable
  } catch (error) {
    console.error('Fingerprint', error)
    return false
  }
}

/** Shows Android's own fingerprint window. False when the user closed it, or the phone refused. */
export async function askFingerprint(title: string): Promise<boolean> {
  if (!isThere()) return false
  try {
    const { AndroidBiometryStrength, BiometricAuth } = await load()
    await BiometricAuth.authenticate({
      androidTitle: title,
      cancelTitle: 'Use PIN',
      androidBiometryStrength: AndroidBiometryStrength.strong,
      allowDeviceCredential: false,
      androidConfirmationRequired: false,
    })
    return true
  } catch {
    return false
  }
}
