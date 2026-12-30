/** What a release is made of. The same folder goes from signing to GitHub's release and from there onto the page. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface File {
  file: string
  bytes: number
  sha256: string
}

export interface Release {
  version: string
  /** When it was signed, as "2027-01-31T10:00:00.000Z". */
  published: string
  android: File
  /** With what an installed app checks an update by. */
  windows: File & { signature: string }
}

/** Beside the two apps, in the folder and on GitHub. */
export const ABOUT = 'release.json'

export const androidName = (version: string) => `Goalwren-${version}.apk`
/** Tauri's own name for it. */
export const windowsName = (version: string) => `Goalwren_${version}_x64-setup.exe`

export const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

export function fileIn(folder: string, file: string): File {
  const data = readFileSync(join(folder, file))
  return { file, bytes: data.length, sha256: sha256(data) }
}

export const readRelease = (folder: string): Release =>
  JSON.parse(readFileSync(join(folder, ABOUT), 'utf8'))

/** Cloudflare takes no larger file. */
export const LARGEST = 25 * 1024 * 1024

export const app = join(import.meta.dirname, '../..')
export const tauri = JSON.parse(readFileSync(join(app, 'src-tauri/tauri.conf.json'), 'utf8'))
export const ourVersion: string = JSON.parse(
  readFileSync(join(app, 'package.json'), 'utf8'),
).version

/** Tauri's command line, in the folder that tauri-cli.ts made. */
export const programIn = (folder: string) => join(folder, 'node_modules/@tauri-apps/cli/tauri.js')

/** Ends a script with a sentence that GitHub shows on the run's first page. */
export function stop(...reasons: string[]): never {
  for (const reason of reasons) console.log(`::error::${reason}`)
  process.exit(1)
}
