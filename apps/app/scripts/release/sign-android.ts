/**
 * Signs the Android app. The key comes from the environment and is only in a file of its own while this runs:
 *
 *   node scripts/release/sign-android.ts <unsigned.apk> <signed.apk>
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { androidTool } from './apk.ts'
import { stop } from './release.ts'

const [unsigned = '', signed = ''] = process.argv.slice(2)
const { ANDROID_SIGNING_KEY: key, ANDROID_SIGNING_KEY_PASSWORD: password } = process.env
if (!key || !password)
  stop(
    'ANDROID_SIGNING_KEY or ANDROID_SIGNING_KEY_PASSWORD is missing in GitHub’s environment "release". The steps are in docs/setup/android.md, step 4.',
  )

let signedIt = false
const folder = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'key-'))
try {
  const store = join(folder, 'key.pfx')
  writeFileSync(store, Buffer.from(key, 'base64'), { mode: 0o600 })
  const aligned = join(folder, 'aligned.apk')
  androidTool('zipalign', ['-P', '16', '4', unsigned, aligned])
  // The file has one key, so it needs no name. The password goes past the command line, which others could read.
  const from = [
    '--ks',
    store,
    '--ks-type',
    'PKCS12',
    '--ks-pass',
    'env:ANDROID_SIGNING_KEY_PASSWORD',
  ]
  const how = ['--v4-signing-enabled', 'false', '--out', signed]
  androidTool('apksigner', ['sign', ...from, ...how, aligned])
  signedIt = true
} catch {
  // What the tools say isn't repeated: these logs are public.
} finally {
  rmSync(folder, { recursive: true, force: true })
}
// Not above: ending there would leave the key behind.
if (!signedIt)
  stop(
    'The Android app could not be signed. ANDROID_SIGNING_KEY and ANDROID_SIGNING_KEY_PASSWORD don’t belong together, or the key was not copied whole. Do docs/setup/android.md, step 4, again.',
  )
console.log('The Android app is signed')
