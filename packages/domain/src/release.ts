/** Three numbers from 0 to 99, as "1.10.2". Every app and every release uses only this. */
const VERSION = /^(0|[1-9]\d?)\.(0|[1-9]\d?)\.(0|[1-9]\d?)$/

/** The number Android compares versions by. "1.10.2" is 11002. Null for anything that isn't a version of ours. */
export function versionCode(version: string): number | null {
  const [, major, minor, patch] = VERSION.exec(version) ?? []
  return major ? Number(major) * 10_000 + Number(minor) * 100 + Number(patch) : null
}

export function isNewer(version: string, than: string): boolean {
  const [a, b] = [versionCode(version), versionCode(than)]
  return a !== null && b !== null && a > b
}

/** The version in what our own address answers about the newest release. Null for anything of another shape. */
export function publishedVersion(answer: unknown): string | null {
  const { version } = (answer ?? {}) as { version?: unknown }
  return typeof version === 'string' && versionCode(version) !== null ? version : null
}
