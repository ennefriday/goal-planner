/**
 * Keeps what is on the screen out of Android's list of recent apps, and out of screenshots: Android offers no way
 * to have the first without the second. Does nothing elsewhere.
 */
import { Capacitor } from '@capacitor/core'

/** How many things on the screen ask for it now. */
let asking = 0
let isPrivate = false

/** The screen stays private until everyone who asked has let go. Returns the function that lets go, once. */
export function keepScreenPrivate(): () => void {
  let isAsking = true
  asking++
  settle()
  return () => {
    if (!isAsking) return
    isAsking = false
    asking--
    settle()
  }
}

/** A moment later, so that going from one private screen to the next doesn't uncover anything in between. */
function settle() {
  queueMicrotask(() => {
    if (isPrivate === asking > 0) return
    isPrivate = asking > 0
    void tellAndroid(isPrivate)
  })
}

async function tellAndroid(on: boolean): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return
  try {
    const { PrivacyScreen } = await import('@capacitor/privacy-screen')
    if (on) await PrivacyScreen.enable({ android: { dimBackground: true } })
    else await PrivacyScreen.disable()
  } catch (error) {
    console.error('Private screen', error)
  }
}
