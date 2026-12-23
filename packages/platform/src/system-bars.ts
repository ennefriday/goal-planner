import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'

/** Keeps the phone's clock and battery icons readable when the app's theme changes. */
export function matchSystemBars(dark: boolean) {
  if (!Capacitor.isNativePlatform()) return
  const style = dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light
  SystemBars.setStyle({ style }).catch((error) => console.error('System bars', error))
}
