/** Is this folder a whole release of ours? Held against what is written in this repo, so without any secret. */
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ANDROID_CERTIFICATE } from '../../../../packages/platform/src/known.ts'
import { problemWithApk } from './apk.ts'
import { androidName, fileIn, LARGEST, type Release, tauri, windowsName } from './release.ts'
import { problemWith as problemWithInstaller } from './windows-signature.ts'

const PUBLIC = { certificate: ANDROID_CERTIFICATE, publicKey: tauri.plugins.updater.pubkey }

/** Everything that is wrong with it. An empty list means that it may go out. */
export function problemsWith(folder: string, release: Release, known = PUBLIC): string[] {
  const { version, android, windows } = release
  const names = [androidName(version), windowsName(version)]
  if ([android.file, windows.file].join() !== names.join())
    return [`The files are not called ${names.join(' and ')}`]
  const problems: string[] = []
  for (const { file, sha256 } of [android, windows]) {
    if (fileIn(folder, file).sha256 !== sha256) problems.push(`${file}: It is another file`)
    if (statSync(join(folder, file)).size > LARGEST)
      problems.push(`${file}: Cloudflare takes no file over 25 MB`)
  }
  const apk = problemWithApk(join(folder, android.file), version, known.certificate)
  if (apk) problems.push(`${android.file}: ${apk}`)
  const installer = problemWithInstaller({
    installer: readFileSync(join(folder, windows.file)),
    signature: windows.signature,
    publicKey: known.publicKey,
    version,
  })
  if (installer) problems.push(`${windows.file}: ${installer}`)
  return problems
}
