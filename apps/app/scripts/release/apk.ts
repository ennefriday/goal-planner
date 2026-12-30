/** The signed Android app, looked at with Android's own tools, which every GitHub machine has. */
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { versionCode } from '../../../../packages/domain/src/release.ts'

/** The newest build tools there are. */
function toolFolder(): string {
  const { ANDROID_HOME } = process.env
  if (!ANDROID_HOME) throw new Error('ANDROID_HOME is not set')
  const all = join(ANDROID_HOME, 'build-tools')
  const byNumber = new Intl.Collator('en', { numeric: true })
  const newest = readdirSync(all)
    .filter((name) => /^\d+\.\d+\.\d+$/.test(name))
    .sort(byNumber.compare)
    .at(-1)
  if (!newest) throw new Error('There are no Android build tools here')
  return join(all, newest)
}

export function androidTool(
  name: 'aapt2' | 'apksigner' | 'zipalign',
  args: string[],
  env: Record<string, string> = {},
): string {
  return execFileSync(join(toolFolder(), name), args, {
    encoding: 'utf8',
    stdio: 'pipe',
    env: { ...process.env, ...env },
  })
}

type Said = { signature: string; package: string; version: string; certificate: string }

/** What is wrong with it, or null. `signature` and `package` are what the two tools said. */
export function problemWith({
  signature,
  package: about,
  version,
  certificate,
}: Said): string | null {
  const signers = new Set(
    [...signature.matchAll(/certificate SHA-256 digest: ([0-9a-f]{64})/g)].map(([, one]) => one),
  )
  if (!/^Number of signers: 1$/m.test(signature) || signers.size !== 1)
    return 'It does not have exactly one signature'
  if (!signers.has(certificate)) return 'It is signed with another key than ours'
  const [, name, code, called] =
    /^package: name='([^']*)' versionCode='([^']*)' versionName='([^']*)'/m.exec(about) ?? []
  if (name !== 'app.goalwren.mobile') return `It is ${name ?? 'nothing we know'}, not our app`
  if (called !== version || code !== String(versionCode(version)))
    return `It is version ${called} (${code}), not ${version}`
  return /^application-debuggable/m.test(about) ? 'It is a test app: it can be debugged' : null
}

export function problemWithApk(apk: string, version: string, certificate: string): string | null {
  let signature: string
  try {
    signature = androidTool('apksigner', ['verify', '--verbose', '--print-certs', apk])
  } catch {
    return 'It is not signed, or it was changed after signing'
  }
  const about = androidTool('aapt2', ['dump', 'badging', apk])
  return problemWith({ signature, package: about, version, certificate })
}
