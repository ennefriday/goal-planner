import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { versionCode } from '@goalwren/domain'
import { ANDROID_CERTIFICATE, OUR_SITE } from '@goalwren/platform/known'
import { describe, expect, it } from 'vitest'
import { problemWith as problemWithApk } from '../../scripts/release/apk'
import { forWindows } from '../../scripts/release/lay-out'
import { missingFrom, unprotected, wrongWith } from '../../scripts/release/ready'
import {
  androidName,
  ourVersion,
  type Release,
  tauri,
  windowsName,
} from '../../scripts/release/release'
import { problemWith as problemWithInstaller } from '../../scripts/release/windows-signature'

const text = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')

describe('one version for every app', () => {
  it('is a version of three numbers, in package.json', () => {
    expect(versionCode(ourVersion)).toBeGreaterThanOrEqual(10_000)
  })

  it('is what Android, Windows, the app itself and Cloudflare take', () => {
    const gradle = text('android/app/build.gradle')
    expect(gradle).toContain("file('../../package.json')")
    // As in `versionCode` of packages/domain. The release checks the finished app against that one.
    expect(gradle).toContain('versionCode major * 10000 + minor * 100 + patch\n')
    expect(gradle).toContain('versionName appVersion\n')
    expect(tauri.version).toBe('../package.json')
    expect(text('vite.config.ts')).toContain('__APP_VERSION__: JSON.stringify(app.version)')
    expect(text('../worker/deploy.sh')).toContain("require('../app/package.json').version")
  })
})

describe('what is written down for the release', () => {
  it('fits together, as far as it is there', () => {
    expect(ANDROID_CERTIFICATE).toMatch(/^([0-9a-f]{64})?$/)
    expect(OUR_SITE).toMatch(/^(https:\/\/[a-z0-9.-]+)?$/)
    expect(tauri.plugins.updater.endpoints).toEqual(
      OUR_SITE ? [`${OUR_SITE}/windows/latest.json`] : [],
    )
  })

  it('is asked for, one by one and with the place of its steps, while it is missing', () => {
    const none = { site: '', certificate: '', publicKey: '', endpoints: [] }
    expect(missingFrom(none).join('\n')).toMatch(
      /address of the landing page[\s\S]*docs\/setup\/android\.md[\s\S]*docs\/setup\/windows\.md/,
    )
    const all = {
      site: 'https://a.example',
      certificate: 'c',
      publicKey: 'p',
      endpoints: ['https://a.example/windows/latest.json'],
    }
    expect(missingFrom(all)).toEqual([])
    expect(missingFrom({ ...all, endpoints: ['https://b.example/latest.json'] })).toHaveLength(1)
  })
})

describe('the release button', () => {
  const right = { asked: '1.1.0', ours: '1.1.0', published: '1.0.0', branch: 'main' }

  it('takes the version of the code, when it is newer than the one that is out', () => {
    expect(wrongWith(right)).toEqual([])
    expect(wrongWith({ ...right, published: undefined })).toEqual([])
  })

  it('says what is wrong otherwise', () => {
    expect(wrongWith({ ...right, branch: 'claude/x' })[0]).toContain('main only')
    expect(wrongWith({ ...right, asked: 'v1.1' })[0]).toContain('three numbers')
    expect(wrongWith({ ...right, asked: '1.2.0' })[0]).toContain('Type 1.1.0')
    expect(wrongWith({ ...right, published: '1.1.0' })[0]).toContain('already out')
    expect(wrongWith({ ...right, published: '1.2.0' })[0]).toContain('higher number')
  })

  it('refuses while GitHub would sign without asking', () => {
    const protection_rules = [{ type: 'required_reviewers' }, { type: 'branch_policy' }]
    const deployment_branch_policy = { protected_branches: false, custom_branch_policies: true }
    expect(unprotected({ protection_rules, deployment_branch_policy })).toEqual([])
    expect(unprotected(null)[0]).toContain('no environment')
    expect(unprotected({ deployment_branch_policy })[0]).toContain('approval')
    expect(unprotected({ protection_rules, deployment_branch_policy: null })[0]).toContain('main')
  })
})

describe('the signature of the Android app', () => {
  const certificate = 'ab'.repeat(32)
  const good = {
    signature: `Verifies\nNumber of signers: 1\nV3.0 Signer: certificate SHA-256 digest: ${certificate}\nV3.0 Signer: public key SHA-256 digest: ${'cd'.repeat(32)}\n`,
    package:
      "package: name='app.goalwren.mobile' versionCode='10200' versionName='1.2.0' platform\n",
    version: '1.2.0',
    certificate,
  }

  it('has to be the known one, on the right app', () => {
    expect(problemWithApk(good)).toBeNull()
    expect(problemWithApk({ ...good, certificate: 'cd'.repeat(32) })).toContain('another key')
    // While the known one isn't written down, nothing fits.
    expect(problemWithApk({ ...good, certificate: '' })).toContain('another key')
    expect(problemWithApk({ ...good, signature: good.signature.replace(': 1', ': 2') })).toContain(
      'exactly one',
    )
    expect(problemWithApk({ ...good, version: '1.2.1' })).toContain('version 1.2.0')
    expect(
      problemWithApk({ ...good, package: good.package.replace('mobile', 'mobile.dev') }),
    ).toContain('not our app')
    expect(
      problemWithApk({ ...good, package: `${good.package}application-debuggable\n` }),
    ).toContain('test app')
  })
})

describe('the signature of the Windows app', () => {
  // As Tauri writes them, with a key of this test.
  const { privateKey, publicKey: open } = generateKeyPairSync('ed25519')
  const id = Buffer.from('12345678')
  const wrap = (...lines: string[]) => Buffer.from(`${lines.join('\n')}\n`).toString('base64')
  const installer = Buffer.from('an installer')
  const publicKey = wrap(
    'untrusted comment: minisign public key',
    Buffer.concat([
      Buffer.from('Ed'),
      id,
      open.export({ format: 'der', type: 'spki' }).subarray(-32),
    ]).toString('base64'),
  )
  const signed = (comment: string, claims = comment) => {
    const main = sign(null, createHash('blake2b512').update(installer).digest(), privateKey)
    const overall = sign(null, Buffer.concat([main, Buffer.from(comment)]), privateKey)
    return wrap(
      'untrusted comment: signature from tauri secret key',
      Buffer.concat([Buffer.from('ED'), id, main]).toString('base64'),
      `trusted comment: ${claims}`,
      overall.toString('base64'),
    )
  }
  const about = (version: string) => `timestamp:1\tfile:a.exe\tversion:${version}`
  const good = { installer, signature: signed(about('1.2.0')), publicKey, version: '1.2.0' }

  it('has to be ours, for this file and this version', () => {
    expect(problemWithInstaller(good)).toBeNull()
    expect(problemWithInstaller({ ...good, installer: Buffer.from('evil') })).toContain('changed')
    expect(problemWithInstaller({ ...good, version: '1.3.0' })).toContain('version:1.2.0')
    const claimed = signed(about('1.2.0'), about('1.3.0'))
    expect(problemWithInstaller({ ...good, signature: claimed, version: '1.3.0' })).toContain(
      'says about the file',
    )
    expect(problemWithInstaller({ ...good, signature: '' })).toContain('not signed')
    expect(problemWithInstaller({ ...good, publicKey: '' })).toContain('public key')
  })
})

it('tells installed Windows apps where the next version is, with its signature', () => {
  const file = { bytes: 1, sha256: 'x' }
  const release: Release = {
    version: '1.2.0',
    published: '2027-01-31T10:00:00.000Z',
    android: { ...file, file: androidName('1.2.0') },
    windows: { ...file, file: windowsName('1.2.0'), signature: 'signed' },
  }
  expect(forWindows(release, 'https://a.example')).toEqual({
    version: '1.2.0',
    pub_date: '2027-01-31T10:00:00.000Z',
    platforms: {
      'windows-x86_64': {
        signature: 'signed',
        url: 'https://a.example/windows/Goalwren_1.2.0_x64-setup.exe',
      },
    },
  })
})
