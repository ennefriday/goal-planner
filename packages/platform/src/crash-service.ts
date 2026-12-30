/** Sentry's address, for the app, for the security policies and for the build. Without an address there are no crash reports. */

export interface CrashService {
  /** What the security policies have to allow. */
  origin: string
  /** Where a report goes. */
  url: string
}

/** Reads the DSN as Sentry shows it: `https://<public key>@<host>/<project>`. Null when there is none. */
export function crashService(dsn: string): CrashService | null {
  if (!dsn) return null
  const [, key, host, project] = /^https:\/\/(\w+)@([a-z\d.-]+)\/(\d+)$/.exec(dsn) ?? []
  if (!host) throw new Error('The address for crash reports is not a DSN of Sentry')
  const origin = `https://${host}`
  return { origin, url: `${origin}/api/${project}/envelope/?sentry_key=${key}&sentry_version=7` }
}

/**
 * The number by which Sentry finds the source map of a file. It is counted from the file's name, which the build changes
 * with every change of the content. So the app can say it without carrying it along.
 */
export function debugId(file: string): string {
  let id = ''
  for (let part = 0; part < 4; part++) {
    let sum = 0x811c9dc5 ^ part
    for (const char of file) sum = Math.imul(sum ^ (char.codePointAt(0) ?? 0), 0x01000193)
    // Mixed once more, or two names that differ at the end would differ little.
    sum = Math.imul(sum ^ (sum >>> 15), 0x2c1b3c6d)
    id += ((sum ^ (sum >>> 13)) >>> 0).toString(16).padStart(8, '0')
  }
  return id.replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, '$1-$2-4$3-8$4-$5')
}
