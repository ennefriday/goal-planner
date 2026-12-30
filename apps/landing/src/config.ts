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
}

const OURS: Config = {
  site: null,
  android: null,
  windows: null,
  webApp: null,
  formKey: '5d0fb261-34ef-4f1b-959a-24cbf511d0ba',
}

/** The tests build the page a second time, as if everything was out. */
export const CONFIG: Config = process.env.LANDING_CONFIG
  ? JSON.parse(process.env.LANDING_CONFIG)
  : OURS
