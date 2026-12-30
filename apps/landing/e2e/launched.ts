import type { Config } from '../src/config'

/** As if everything was out. All of it is made up, and nobody can ever have these addresses. */
export const LAUNCHED: Config = {
  site: 'https://goalwren.invalid',
  android: {
    version: '1.0.0',
    date: '2027-01-31',
    bytes: 24_300_000,
    url: 'https://files.goalwren.invalid/goalwren-1.0.0.apk',
  },
  windows: {
    version: '1.0.1',
    date: '2027-02-02',
    bytes: 6_100_000,
    url: 'https://files.goalwren.invalid/goalwren-1.0.1.exe',
  },
  webApp: 'https://app.goalwren.invalid/',
  formKey: '00000000-0000-0000-0000-000000000000',
  crashReports: 'https://key@o1.ingest.de.sentry.io/1',
}

/** Before anything is out. Said here, so that the tests don't change with what is really set in src/config.ts. */
export const NOTHING_YET: Config = {
  site: null,
  android: null,
  windows: null,
  webApp: null,
  formKey: null,
  crashReports: null,
}
