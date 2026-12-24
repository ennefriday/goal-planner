import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

/** A light tap under the finger. Does nothing on devices that can't, such as an iPhone browser. */
export function tapFeedback() {
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
}

/** One short vibration for a badge, a little firmer than a tap. */
export function rewardFeedback() {
  // A browser refuses it until the page was touched, and logs that as an error.
  if (!Capacitor.isNativePlatform() && !navigator.userActivation?.hasBeenActive) return
  Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {})
}
