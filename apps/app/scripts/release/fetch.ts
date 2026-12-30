/**
 * Fetches the newest release from GitHub into the landing page, for every deployment of it:
 *
 *   node scripts/release/fetch.ts <folder of the page>
 *
 * Before the first release there is nothing to do. If one exists but can't be had, or isn't ours, this fails, and so
 * nothing is deployed: a page without its downloads would also end the updates of installed apps.
 */
import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OUR_SITE } from '../../../../packages/platform/src/known.ts'
import { problemsWith } from './check.ts'
import { ask, newestRelease } from './github.ts'
import { layOut } from './lay-out.ts'
import { ABOUT, androidName, readRelease, stop, windowsName } from './release.ts'

const [page] = process.argv.slice(2)
if (!page) throw new Error('Name the folder to write to')

const newest = await newestRelease()
// For the web version, which sends phones with Android there once there is an app.
if (newest && process.env.GITHUB_OUTPUT)
  appendFileSync(process.env.GITHUB_OUTPUT, `page=${OUR_SITE}/#get\n`)
if (newest) {
  const folder = mkdtempSync(join(tmpdir(), 'release-'))
  const get = async (name: string) => {
    const asset = newest.assets.find((one) => one.name === name)
    const answer = asset && (await ask(asset.url, 'application/octet-stream'))
    if (!answer) stop(`The release ${newest.version} on GitHub has no ${name}.`)
    writeFileSync(join(folder, name), new Uint8Array(await answer.arrayBuffer()))
  }
  const { version } = newest
  for (const name of [ABOUT, androidName(version), windowsName(version)]) await get(name)
  const release = readRelease(folder)
  const problems =
    release.version === version
      ? problemsWith(folder, release)
      : [`It says it is ${release.version}`]
  if (problems.length > 0)
    stop(...problems.map((problem) => `Release ${version} on GitHub. ${problem}.`))
  layOut(folder, release, page)
}
console.log(newest ? `Release ${newest.version} is in ${page}` : 'There is no release yet')
