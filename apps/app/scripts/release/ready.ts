/**
 * The first thing the release button does: is everything there for the version in VERSION? If not, it says in simple words
 * what is missing, before anything is built.
 */
import { isNewer, versionCode } from '../../../../packages/domain/src/release.ts'
import { ANDROID_CERTIFICATE, OUR_SITE } from '../../../../packages/platform/src/known.ts'
import { ask, newestRelease } from './github.ts'
import { ourVersion, stop, tauri } from './release.ts'

export interface Setting {
  site: string
  certificate: string
  publicKey: string
  endpoints: string[]
}

/** What only the owner can make, and where the steps are. */
export function missingFrom({ site, certificate, publicKey, endpoints }: Setting): string[] {
  const missing: string[] = []
  if (!site)
    missing.push(
      'The address of the landing page is not written down yet. Send it in chat: it is in Cloudflare, under Workers & Pages, goalwren-landing.',
    )
  else if (endpoints.join() !== `${site}/windows/latest.json`)
    missing.push(
      '`endpoints` in tauri.conf.json is not the address of the landing page, so Windows apps would look in the wrong place.',
    )
  if (!certificate)
    missing.push(
      'The Android key is not made yet, or its fingerprint was not sent in chat. The steps are in docs/setup/android.md.',
    )
  if (!publicKey)
    missing.push(
      'The Windows key is not made yet, or its public half was not sent in chat. The steps are in docs/setup/windows.md.',
    )
  return missing
}

type Asked = {
  asked: string
  ours: string
  published: string | undefined
  branch: string | undefined
}

export function wrongWith({ asked, ours, published, branch }: Asked): string[] {
  if (branch !== 'main')
    return ['A release is made from main only. Choose main beside "Use workflow from".']
  if (versionCode(asked) === null)
    return ['The version has to be three numbers with dots, for example 1.0.0.']
  if (asked !== ours)
    return [
      `The code on main is version ${ours}, and you asked for ${asked}. Type ${ours}, or say in chat which version comes next.`,
    ]
  if (published && !isNewer(asked, published))
    return [
      `Version ${published} is already out. The next one needs a higher number. Say so in chat.`,
    ]
  return []
}

interface Environment {
  protection_rules?: { type: string }[]
  deployment_branch_policy?: unknown
}

/** Without them GitHub would sign without asking anyone. */
export function unprotected(environment: Environment | null): string[] {
  const rules = environment?.protection_rules?.map(({ type }) => type) ?? []
  const steps = 'The steps are in docs/setup/github.md, step 2.'
  if (!environment) return [`GitHub has no environment called "release" yet. ${steps}`]
  if (!rules.includes('required_reviewers'))
    return [`The environment "release" does not ask for your approval. ${steps}`]
  if (!environment.deployment_branch_policy)
    return [
      `The environment "release" may be used from every branch, and not only from main. ${steps}`,
    ]
  return []
}

if (import.meta.main) {
  const { VERSION = '', GITHUB_REF_NAME } = process.env
  const environment = await ask('environments/release')
  const problems = [
    ...wrongWith({
      asked: VERSION,
      ours: ourVersion,
      published: (await newestRelease())?.version,
      branch: GITHUB_REF_NAME,
    }),
    ...missingFrom({
      site: OUR_SITE,
      certificate: ANDROID_CERTIFICATE,
      publicKey: tauri.plugins.updater.pubkey,
      endpoints: tauri.plugins.updater.endpoints,
    }),
    ...unprotected(environment && (await environment.json())),
  ]
  if (problems.length > 0) stop('Nothing was built or put online. This is missing:', ...problems)
  console.log(`Version ${VERSION} can be made`)
}
