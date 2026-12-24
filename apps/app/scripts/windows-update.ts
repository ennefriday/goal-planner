/**
 * Makes the folder that new versions of the Windows app come from, out of a signed release build:
 *
 *   node scripts/windows-update.ts <folder>
 *
 * It then holds the installer and `latest.json`, which installed apps read. Their address is `endpoints` in
 * tauri.conf.json, and the two files have to be served there, side by side. See docs/setup/windows.md.
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

type Release = {
  config: { productName: string; plugins: { updater: { endpoints: string[] } } }
  version: string
  signatureOf: (installer: string) => string
  now: Date
}

/** The installer of this version, and what `latest.json` says about it. The format is Tauri's own. */
export function latestOf({ config, version, signatureOf, now }: Release) {
  const [address] = config.plugins.updater.endpoints
  if (!address)
    throw new Error('`endpoints` in tauri.conf.json is not set, so nobody would find it')
  const installer = `${config.productName}_${version}_x64-setup.exe`
  const url = new URL(installer, address).href
  const signature = signatureOf(installer).trim()
  const platforms = { 'windows-x86_64': { signature, url } }
  return { installer, latest: { version, pub_date: now.toISOString(), platforms } }
}

if (import.meta.main) {
  const [folder] = process.argv.slice(2)
  if (!folder) throw new Error('Name the folder to write to')
  const app = join(import.meta.dirname, '..')
  const built = join(app, 'src-tauri/target/release/bundle/nsis')
  const read = (...path: string[]) => readFileSync(join(...path), 'utf8')

  const { installer, latest } = latestOf({
    config: JSON.parse(read(app, 'src-tauri/tauri.conf.json')),
    version: JSON.parse(read(app, 'package.json')).version,
    signatureOf: (name) => read(built, `${name}.sig`),
    now: new Date(),
  })
  mkdirSync(folder, { recursive: true })
  cpSync(join(built, installer), join(folder, installer))
  writeFileSync(join(folder, 'latest.json'), `${JSON.stringify(latest, null, 2)}\n`)
  console.log(`Version ${latest.version} is in ${folder}`)
}
