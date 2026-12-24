import { Haptics, ImpactStyle } from '@capacitor/haptics'

/** A light tap under the finger. Does nothing on devices that can't, such as an iPhone browser. */
export function tapFeedback() {
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
}
