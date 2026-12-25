import type { Config, Download } from '../config'

export type Device = 'android' | 'windows' | 'iphone'

export interface Way {
  name: string
  /** Shown while there is nothing to get yet. */
  soon: string
  steps: { text: string; hint?: string }[]
  note: string
}

export const WAYS: Record<Device, Way> = {
  android: {
    name: 'Android',
    soon: 'The Android app opens at launch. This is how you’ll get it.',
    steps: [
      { text: 'Download the app from this page' },
      {
        text: 'Open the file and allow the install',
        hint: 'Android asks first. Tap Settings, turn on “Allow from this source”, go back and tap Install.',
      },
      { text: 'Sign up and add your first habit' },
    ],
    note: 'For Android phones. The Play Store comes later.',
  },
  windows: {
    name: 'Windows',
    soon: 'The Windows app opens at launch. This is how you’ll get it.',
    steps: [
      { text: 'Download the installer from this page' },
      {
        text: 'Open it and follow the steps',
        hint: 'Windows warns about apps it doesn’t know yet. Choose “More info”, then “Run anyway”.',
      },
      { text: 'Sign in. Your goals are already there' },
    ],
    note: 'For Windows computers.',
  },
  iphone: {
    name: 'iPhone',
    soon: 'The iPhone version opens at launch. This is how you’ll get it.',
    steps: [
      { text: 'Open Goalwren in Safari' },
      {
        text: 'Tap Share, then Add to Home Screen',
        hint: 'In newer versions of Safari, Share is behind the three dots.',
      },
      { text: 'Open it from there and allow notifications' },
    ],
    note: 'On an iPhone, reminders need the home screen app and an internet connection.',
  },
}

export const DEVICES = Object.keys(WAYS) as Device[]

/** What a browser says about itself. An iPad calls itself a Mac, but no Mac has a touch screen. */
export function guessDevice(userAgent: string, touches: number): Device {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'iphone'
  if (/Macintosh/.test(userAgent) && touches > 1) return 'iphone'
  return /Windows/.test(userAgent) ? 'windows' : 'android'
}

const MONTHS =
  'January February March April May June July August September October November December'
const monthOf = (month: number) => MONTHS.split(' ')[month - 1]

/** "Version 1.0.0, 24 MB, 31 January 2027" */
export function about({ version, date, bytes }: Download): string {
  const [year, month, day] = date.split('-').map(Number)
  const size = Math.max(1, Math.round(bytes / 1_000_000))
  return `Version ${version}, ${size} MB, ${day} ${monthOf(month ?? 1)} ${year}`
}

export interface Offer {
  label: string
  url: string
  about: string
}

/** The button of a device, or null while there is nothing behind it. */
export function offerFor(device: Device, config: Config): Offer | null {
  if (device === 'iphone') {
    const url = config.webApp
    if (!url) return null
    return { label: 'Open Goalwren', url, about: `On your iPhone: ${new URL(url).host}` }
  }
  const download = config[device]
  if (!download) return null
  return { label: `Download for ${WAYS[device].name}`, url: download.url, about: about(download) }
}
