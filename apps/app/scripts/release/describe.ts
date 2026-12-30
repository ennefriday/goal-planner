/**
 * Checks a signed folder against what is written in this repo, and describes it in `release.json`:
 *
 *   node scripts/release/describe.ts <folder> <version>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { problemsWith } from './check.ts'
import { ABOUT, androidName, fileIn, type Release, stop, windowsName } from './release.ts'

const [folder = '', version = ''] = process.argv.slice(2)
const installer = windowsName(version)
const release: Release = {
  version,
  published: new Date().toISOString(),
  android: fileIn(folder, androidName(version)),
  windows: {
    ...fileIn(folder, installer),
    signature: readFileSync(join(folder, `${installer}.sig`), 'utf8').trim(),
  },
}
const problems = problemsWith(folder, release)
if (problems.length > 0) stop('Nothing was put online.', ...problems)
writeFileSync(join(folder, ABOUT), `${JSON.stringify(release, null, 2)}\n`)
console.log(`Both apps are version ${version} and signed with our keys`)
