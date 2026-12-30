import { existsSync, readFileSync } from 'node:fs'
import { OUR_CRASH_REPORTS } from '../../../packages/platform/src/known'

/**
 * Everything about the page that changes at a launch. All of it is public. While something is missing, the page says so
 * or leaves its place out: there is never a button that leads nowhere.
 */
export interface Download {
  version: string
  /** The day it came out, as "2027-01-31". */
  date: string
  bytes: number
  url: string
}

export interface Config {
  /** The address of this page, as "https://example.com". Search engines are asked to stay away until it is set. */
  site: string | null
  android: Download | null
  windows: Download | null
  /** The address of the web version, which iPhones use. */
  webApp: string | null
  /** The access key of Web3Forms. Without it there is no contact form. It is made to be public. */
  formKey: string | null
  /** Where the app's crash reports go, as Sentry's DSN. The privacy page tells of them once there is one. */
  crashReports: string | null
}

interface Released {
  version: string
  published: string
  android: { file: string; bytes: number }
  windows: { file: string; bytes: number }
}

/** The two buttons of a release, whose files lie on this page itself. */
export function downloads(
  release: Released | null,
): { android: Download; windows: Download } | { android: null; windows: null } {
  if (!release) return { android: null, windows: null }
  const { version, published, android, windows } = release
  const from = (folder: string, { file, bytes }: Released['android']): Download => ({
    version,
    date: published.slice(0, 10),
    bytes,
    url: `/${folder}/${file}`,
  })
  return { android: from('download', android), windows: from('windows', windows) }
}

/** The release puts this file here before it builds the page, and so does every later deployment. Never by hand. */
const RELEASE = 'public/download/latest.json'

const OURS: Config = {
  site: null,
  ...downloads(existsSync(RELEASE) ? JSON.parse(readFileSync(RELEASE, 'utf8')) : null),
  webApp: null,
  formKey: '5d0fb261-34ef-4f1b-959a-24cbf511d0ba',
  crashReports: OUR_CRASH_REPORTS || null,
}

/** The tests build the page a second time, as if everything was out. */
export const CONFIG: Config = process.env.LANDING_CONFIG
  ? JSON.parse(process.env.LANDING_CONFIG)
  : OURS
