/**
 * Fetches Tauri's command line for signing, and nothing else, so that no other library is near the key:
 *
 *   node scripts/release/tauri-cli.ts <new folder>
 *
 * It takes the version and the checksum of pnpm-lock.yaml. `programIn` says where its program then is.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, programIn } from './release.ts'

const [folder] = process.argv.slice(2)
if (!folder) throw new Error('Name the folder to write to')
const { devDependencies } = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'))
const version = devDependencies['@tauri-apps/cli']
const lock = readFileSync(join(app, '../../pnpm-lock.yaml'), 'utf8')

for (const name of ['cli', 'cli-linux-x64-gnu']) {
  const [, wanted] =
    lock
      .split(`'@tauri-apps/${name}@${version}':\n`)[1]
      ?.match(/^ {4}resolution: \{integrity: (sha512-\S+)\}/) ?? []
  const answer = await fetch(
    `https://registry.npmjs.org/@tauri-apps/${name}/-/${name}-${version}.tgz`,
  )
  if (!wanted || !answer.ok) throw new Error(`@tauri-apps/${name} ${version} can't be had`)
  const data = new Uint8Array(await answer.arrayBuffer())
  if (`sha512-${createHash('sha512').update(data).digest('base64')}` !== wanted)
    throw new Error(`@tauri-apps/${name} ${version} is not the one of pnpm-lock.yaml`)
  const to = join(folder, 'node_modules/@tauri-apps', name)
  mkdirSync(to, { recursive: true })
  writeFileSync(`${to}.tgz`, data)
  execFileSync('tar', ['-xzf', `${to}.tgz`, '-C', to, '--strip-components=1'])
}
// Ends here if it can't run, and not later beside the key.
const said = execFileSync('node', [programIn(folder), '--version'], { encoding: 'utf8' })
console.log(`Ready to sign: ${said.trim()}`)
