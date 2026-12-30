/**
 * The way of a release from the unsigned app to the files of the page, with keys that are made here and thrown away:
 *
 *   node scripts/release/rehearse.ts <unsigned.apk>
 *
 * GitHub runs it with every change, so that the real one holds no surprise. Nothing is sent.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { problemsWith } from './check.ts'
import { layOut } from './lay-out.ts'
import {
  androidName,
  fileIn,
  ourVersion,
  programIn,
  type Release,
  sha256,
  windowsName,
} from './release.ts'

const [unsigned] = process.argv.slice(2)
if (!unsigned) throw new Error('Name the unsigned app')
const folder = mkdtempSync(join(tmpdir(), 'rehearsal-'))
const at = (name: string) => join(folder, name)
const run = (program: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync(program, args, { stdio: 'pipe', env: { ...process.env, ...env } })
const script = (name: string, args: string[], env?: Record<string, string>) =>
  run('node', [join(import.meta.dirname, name), ...args], env)
const password = 'thrown-away-after-this'

try {
  // As a Windows computer makes it (docs/setup/android.md): AES-256, and a name that nobody chose.
  const names = ['-subj', '/CN=Rehearsal', '-keyout', at('key.pem'), '-out', at('own.pem')]
  run('openssl', ['req', '-x509', '-newkey', 'rsa:4096', '-days', '9999', '-nodes', ...names])
  const parts = ['-inkey', at('key.pem'), '-in', at('own.pem'), '-name', 'te-4a1c']
  const locked = ['-keypbe', 'AES-256-CBC', '-certpbe', 'AES-256-CBC', '-macalg', 'sha256']
  const out = ['-passout', `pass:${password}`, '-out', at('key.pfx')]
  run('openssl', ['pkcs12', '-export', ...parts, ...locked, ...out])
  const certificate = sha256(run('openssl', ['x509', '-in', at('own.pem'), '-outform', 'DER']))
  script('sign-android.ts', [unsigned, at(androidName(ourVersion))], {
    ANDROID_SIGNING_KEY: readFileSync(at('key.pfx')).toString('base64'),
    ANDROID_SIGNING_KEY_PASSWORD: password,
  })

  script('tauri-cli.ts', [at('tauri')])
  const tauri = programIn(at('tauri'))
  run('node', [tauri, 'signer', 'generate', '--ci', '-p', password, '-w', at('windows.key')])
  const installer = windowsName(ourVersion)
  writeFileSync(at(installer), 'an installer')
  script('sign-windows.ts', [at(installer), ourVersion, at('tauri')], {
    TAURI_SIGNING_PRIVATE_KEY: readFileSync(at('windows.key'), 'utf8'),
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password,
  })

  const release: Release = {
    version: ourVersion,
    published: new Date().toISOString(),
    android: fileIn(folder, androidName(ourVersion)),
    windows: {
      ...fileIn(folder, installer),
      signature: readFileSync(at(`${installer}.sig`), 'utf8'),
    },
  }
  const known = { certificate, publicKey: readFileSync(at('windows.key.pub'), 'utf8') }
  const expect = (what: string, problems: string[], wanted: RegExp) => {
    const said = problems.join('\n')
    if (!wanted.test(said)) throw new Error(`${what}: "${said}"`)
    console.log(`OK  ${what}${said && `: ${said}`}`)
  }
  expect('both apps are taken', problemsWith(folder, release, known), /^$/)
  layOut(folder, release, at('page'), 'https://example.com')

  const strange = { ...known, certificate: sha256(new Uint8Array()) }
  expect('another Android key', problemsWith(folder, release, strange), /another key than ours/)
  copyFileSync(unsigned, at(androidName(ourVersion)))
  const swapped = { ...release, android: fileIn(folder, androidName(ourVersion)) }
  expect('an unsigned Android app', problemsWith(folder, swapped, known), /not signed/)
  writeFileSync(at(installer), 'an evil installer')
  const changed = { ...release, windows: { ...release.windows, ...fileIn(folder, installer) } }
  expect('a changed installer', problemsWith(folder, changed, known), /exe: The file was changed/)
} finally {
  rmSync(folder, { recursive: true, force: true })
}
