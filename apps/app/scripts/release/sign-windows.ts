/**
 * Signs the Windows installer as an update of a version, and leaves the signature beside it as `.sig`:
 *
 *   node scripts/release/sign-windows.ts <installer> <version> <folder from tauri-cli.ts>
 */
import { execFileSync } from 'node:child_process'
import { programIn, stop } from './release.ts'

const [installer = '', version = '', tools = ''] = process.argv.slice(2)
const { TAURI_SIGNING_PRIVATE_KEY: key, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password } = process.env
if (!key || !password)
  stop(
    'TAURI_SIGNING_PRIVATE_KEY or TAURI_SIGNING_PRIVATE_KEY_PASSWORD is missing in GitHub’s environment "release". The steps are in docs/setup/windows.md, step 4.',
  )
try {
  // It takes the key and the password from the environment.
  execFileSync('node', [programIn(tools), 'signer', 'sign', '--app-version', version, installer], {
    stdio: 'pipe',
  })
} catch {
  stop(
    'The Windows app could not be signed. TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD don’t belong together, or the key was not copied whole. Do docs/setup/windows.md, step 4, again.',
  )
}
console.log('The Windows app is signed')
