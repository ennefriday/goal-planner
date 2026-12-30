/** Puts a release where the landing page's build finds it. Everything in that folder is served as it is. */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { OUR_SITE } from '../../../../packages/platform/src/known.ts'
import type { Release } from './release.ts'

/** What installed Windows apps read. The format is Tauri's own. */
export const forWindows = (
  { version, published, windows }: Release,
  site: string = OUR_SITE,
): object => ({
  version,
  pub_date: published,
  platforms: {
    'windows-x86_64': {
      signature: windows.signature,
      url: `${site}/windows/${windows.file}`,
    },
  },
})

export function layOut(folder: string, release: Release, page: string, site?: string) {
  const write = (path: string, what: object) =>
    writeFileSync(join(page, path), `${JSON.stringify(what, null, 2)}\n`)
  for (const part of ['download', 'windows']) {
    rmSync(join(page, part), { recursive: true, force: true })
    mkdirSync(join(page, part), { recursive: true })
  }
  copyFileSync(join(folder, release.android.file), join(page, 'download', release.android.file))
  copyFileSync(join(folder, release.windows.file), join(page, 'windows', release.windows.file))
  // The page's buttons and the Android app read this one.
  write('download/latest.json', release)
  write('windows/latest.json', forWindows(release, site))
}
