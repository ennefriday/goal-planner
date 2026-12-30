/**
 * Says whether the downloads in a built landing page are still the newest ones, as `newest` for the next steps:
 *
 *   node scripts/release/still-newest.ts <folder of the built page>
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { newestRelease } from './github.ts'

const [page = ''] = process.argv.slice(2)
const file = join(page, 'download/latest.json')
const inPage = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).version : undefined
const newest = (await newestRelease())?.version
const same = inPage === newest

if (!same)
  console.log(`::notice::Left alone: release ${newest} came out and has put the page online.`)
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `newest=${same}\n`)
