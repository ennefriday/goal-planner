/**
 * The private repo that holds the locked copies. It always has exactly one commit, without a parent: each night a new one
 * takes the place of the old one. So what was deleted is in no history, and the repo doesn't grow.
 *
 * The old commit stays in place until GitHub has all of the new one, and the change from one to the other is a single step.
 */
import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isCopy, kept } from './retention.ts'
import { must, Problem, type Ran, run } from './run.ts'

const HOST_KEY = new URL('github-host-key', import.meta.url).pathname
/** Who the commits there are by: the owner's account, whatever name this computer has for itself. */
const OWNER = 'ennefriday'
const EMAIL = `${OWNER}@users.noreply.github.com`
const README = `# Backups of Goalwren

Locked copies of the database, made every night. Each one opens only with the owner's private key.
How to use one is in \`docs/RELEASE.md\` of the Goalwren repo, "Restoring a backup".

This repo must stay private. Nobody changes it by hand.
`

export interface Store {
  /** Fails with a reason if this is not a place for copies. Changes nothing. */
  check(): Promise<{ known: 'private' | 'unknown' }>
  /** Adds a copy, and takes away the ones that are too old. Returns the names of all copies there are now. */
  add(file: string, name: string, tonight: Date): Promise<string[]>
}

export function openStore(repo: string, deployKey: string, work: string): Store {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new Problem('BACKUP_REPO has to look like owner/name.')
  }
  if (repo.toLowerCase() === process.env.GITHUB_REPOSITORY?.toLowerCase()) {
    throw new Problem('BACKUP_REPO is this repo. It has to be a second, private one.')
  }
  const address = `git@github.com:${repo}.git`
  const key = join(work, 'deploy-key')
  const folder = join(work, 'store')
  const env = {
    ...only('GIT_'),
    GIT_SSH_COMMAND: [
      `ssh -F /dev/null -i ${key} -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=30`,
      `-o StrictHostKeyChecking=yes -o UserKnownHostsFile=${HOST_KEY} -o GlobalKnownHostsFile=/dev/null`,
    ].join(' '),
    GIT_AUTHOR_NAME: OWNER,
    GIT_AUTHOR_EMAIL: EMAIL,
    GIT_COMMITTER_NAME: OWNER,
    GIT_COMMITTER_EMAIL: EMAIL,
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  }
  const git = (...args: string[]) => run('git', args, { env, cwd: folder })
  const mustGit = (failure: string, ...args: string[]) =>
    must(failure, 'git', args, { env, cwd: folder })

  /** The commit there now, or '' in a new repo. */
  const current = async (): Promise<string> => {
    const answer = await git('ls-remote', '--heads', address)
    if (!answer.ok) throw new Problem(`The backup repo can't be reached.${whyNot(answer)}`)
    const heads = answer.out
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('\t'))
    if (heads.some(([, name]) => name !== 'refs/heads/main')) {
      throw new Problem('The backup repo has other branches than main, so it is not the right one.')
    }
    return heads[0]?.[0] ?? ''
  }

  return {
    async check() {
      await writeFile(key, `${deployKey.trim()}\n`, { mode: 0o600 })
      await mkdir(folder)
      await mustGit('Git did not start.', 'init', '--quiet')
      await current()
      const open = await isPublic(repo)
      if (open) throw new Problem('The backup repo is PUBLIC. Make it private. Nothing was sent.')
      return { known: open === false ? 'private' : 'unknown' }
    },

    async add(file, name, tonight) {
      const before = await current()
      if (before) {
        const failure = 'The older copies could not be read, so nothing was changed.'
        await mustGit(failure, 'fetch', '--quiet', '--depth=1', address, before)
        await mustGit(failure, 'checkout', '--quiet', '--detach', before)
      }
      const there = (await readdir(folder)).filter((entry) => entry !== '.git')
      if (there.some((entry) => !isCopy(entry) && entry !== 'README.md')) {
        throw new Problem(
          'The backup repo holds something else than copies, so it is not the right one.',
        )
      }
      const copies = there.filter(isCopy)
      if (copies.some((copy) => copy > name)) {
        throw new Problem(
          'The backup repo has a copy from the future. Is the clock right? Nothing was changed.',
        )
      }
      const wanted = kept([...copies, name], tonight)
      for (const copy of copies) if (!wanted.includes(copy)) await rm(join(folder, copy))
      await copyFile(file, join(folder, name))
      await writeFile(join(folder, 'README.md'), README)

      const failure = 'The new set of copies could not be put together. Nothing was changed.'
      await mustGit(failure, 'add', '--all')
      const tree = await mustGit(failure, 'write-tree')
      const files = (await mustGit(failure, 'ls-tree', '--name-only', tree)).split('\n')
      if (files.join() !== ['README.md', ...wanted].join()) throw new Problem(failure)
      const commit = await mustGit(
        failure,
        'commit-tree',
        tree,
        '-m',
        `Backup ${name.slice(9, 19)}`,
      )

      // Only if nothing changed there since `before`. Until GitHub agrees, the old commit stays.
      const push = await git(
        'push',
        '--quiet',
        `--force-with-lease=refs/heads/main:${before}`,
        address,
        `${commit}:refs/heads/main`,
      )
      if ((await current()) !== commit) {
        throw new Problem(
          `The backup repo did not take the new copy. The older ones are still there.${whyNot(push)}`,
        )
      }
      return wanted
    },
  }
}

const only = (prefix: string) =>
  Object.fromEntries(Object.entries(process.env).filter(([name]) => name.startsWith(prefix)))

/** Git's own words stay out of the log, because they name the private repo. */
function whyNot({ complaint }: Ran): string {
  const known: [RegExp, string][] = [
    [/host key verification failed/i, ' The computer that answered is not GitHub.'],
    [
      /read.only|write access|marked as read only/i,
      ' The deploy key may only read. Allow write access.',
    ],
    [
      /repository not found/i,
      ' There is none with the name in BACKUP_REPO that this key belongs to.',
    ],
    [
      /permission denied|invalid format|error in libcrypto/i,
      ' GitHub does not accept BACKUP_DEPLOY_KEY.',
    ],
    [/protected branch|GH006|GH013/i, ' A rule in that repo forbids it. It needs none.'],
  ]
  return known.find(([pattern]) => pattern.test(complaint))?.[1] ?? ''
}

/**
 * Can someone without any key read it? The deploy key can't ask that, so it is asked as a stranger: GitHub hands a public
 * repo to everyone, and says of a private one that it wants a login. Null when GitHub gives no clear answer.
 */
async function isPublic(repo: string): Promise<boolean | null> {
  for (const wait of [0, 3000, 10_000]) {
    await new Promise((done) => setTimeout(done, wait))
    const status = await fetch(`https://github.com/${repo}.git/info/refs?service=git-upload-pack`, {
      signal: AbortSignal.timeout(30_000),
    }).then(
      (answer) => answer.status,
      () => 0,
    )
    if (status === 200) return true
    if (status === 401 || status === 404) return false
  }
  return null
}
