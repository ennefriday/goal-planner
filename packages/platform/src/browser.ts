/** What kind of browser the web version is in: that decides what someone needs before they start. */
import { ANDROID_APP_URL } from './config'

export interface Browser {
  phone: 'iphone' | 'android' | null
  /** The version of Safari. Null in another browser, and in the window that another app opens for a link. */
  safari: number | null
  /** Opened from the home screen, without the bars of a browser. */
  installed: boolean
}

type Facts = { userAgent: string; platform: string; maxTouchPoints: number; installed: boolean }

/** Other browsers and apps on an iPhone. All of them also call themselves Safari, or don't say who they are. */
const NOT_SAFARI =
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|OPX\/|GSA\/|YaBrowser|DuckDuckGo|Ddg\/|Brave|Vivaldi|Focus\/|Instagram|FBAN|FBAV|Line\/|Snapchat|Pinterest/

export function readBrowser({ userAgent, platform, maxTouchPoints, installed }: Facts): Browser {
  // An iPad says that it is a Mac. No Mac has a touch screen. What helps on an iPhone helps there too.
  const isApple =
    /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
  const phone = isApple ? 'iphone' : /Android/.test(userAgent) ? 'android' : null
  const version = /Version\/(\d+).*Safari\//.exec(userAgent)?.[1]
  const safari = isApple && version && !NOT_SAFARI.test(userAgent) ? Number(version) : null
  return { phone, safari, installed }
}

const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches ||
  // iPhones had this one first.
  (navigator as { standalone?: boolean }).standalone === true

export const browser = (): Browser => {
  const { userAgent, platform, maxTouchPoints } = navigator
  return readBrowser({ userAgent, platform, maxTouchPoints, installed: isInstalled() })
}

/**
 * How someone gets Goalwren as an app, if this browser is not the place to start: with the steps of Safari, by opening
 * Safari first, or with the app for Android. Null when they are in the right place.
 */
export type WayIn = { by: 'safari'; version: number } | { by: 'open-safari' } | { by: 'android' }

export function wayIn(
  { phone, safari, installed }: Browser,
  androidApp = ANDROID_APP_URL,
): WayIn | null {
  if (installed || !phone) return null
  if (phone === 'android') return androidApp ? { by: 'android' } : null
  return safari ? { by: 'safari', version: safari } : { by: 'open-safari' }
}

export { ANDROID_APP_URL }
