/**
 * Downloads a release as everyone gets it, and compares it with the folder it came from:
 *
 *   node scripts/release/compare.ts <folder> [address of the page]
 */
import { setTimeout as wait } from 'node:timers/promises'
import { OUR_SITE } from '../../../../packages/platform/src/known.ts'
import { forWindows } from './lay-out.ts'
import { readRelease, sha256, stop } from './release.ts'

const [folder = '', site = OUR_SITE] = process.argv.slice(2)
const release = readRelease(folder)
const { android, windows, version } = release

const get = async (path: string) => {
  const answer = await fetch(`${site}${path}`, { cache: 'no-store' })
  if (!answer.ok) throw new Error(`${path} answers ${answer.status}`)
  return new Uint8Array(await answer.arrayBuffer())
}
const text = async (path: string) => new TextDecoder().decode(await get(path))
const same = async (path: string, wanted: object) => {
  if (JSON.stringify(JSON.parse(await text(path))) !== JSON.stringify(wanted))
    throw new Error(`${path} says something else`)
}

async function look() {
  await same('/download/latest.json', release)
  await same('/windows/latest.json', forWindows(release, site))
  for (const [path, file] of [
    [`/download/${android.file}`, android],
    [`/windows/${windows.file}`, windows],
  ] as const)
    if (sha256(await get(path)) !== file.sha256) throw new Error(`${path} is another file`)
  const page = await text('/')
  for (const path of [`/download/${android.file}`, `/windows/${windows.file}`])
    if (!page.includes(`href="${path}"`)) throw new Error(`The page has no button for ${path}`)
}

// Cloudflare needs a moment to have the new files everywhere.
const TRIES = 12
for (let left = TRIES - 1; ; left--) {
  try {
    await look()
    break
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    if (left === 0)
      stop(
        `Version ${version} is not online as it should be: ${why}. Say so in chat. The old one still works.`,
      )
    console.log(`${why}. Trying again.`)
    await wait(Number(process.env.WAIT_MS ?? 10_000))
  }
}
console.log(`Version ${version} is online at ${site}, byte for byte`)
