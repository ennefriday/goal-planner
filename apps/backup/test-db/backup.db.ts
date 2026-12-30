/** The whole job, against a database made like the real one, a throwaway key and a git repo on this machine. */
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { program } from '../src/database.ts'
import { nameFor } from '../src/retention.ts'
import { startServer } from '../src/server.ts'
import { openStore } from '../src/store.ts'
import { likeNewProject } from '../src/trial.ts'

const here = import.meta.dirname
const work = mkdtempSync('/tmp/goalwren-test.')
const repo = join(work, 'someone/copies.git')
const git = (...args: string[]) =>
  execFileSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
const socket = encodeURIComponent(process.env.PGHOST ?? '')
const psql = (sql: string, env = {}) =>
  execFileSync('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-c', sql], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  }).trim()

let publicKey = ''
beforeAll(() => {
  execFileSync('psql', ['-Xq', '-o', '/dev/null', '-f', join(here, 'like-supabase.sql')])
  // As the owner does it in the SQL editor: as `postgres`, which is no superuser.
  expect(psql('select private.new_backup_login()', { PGUSER: 'postgres' })).toMatch(
    /^[0-9a-f]{64}$/,
  )
  execFileSync('age-keygen', ['-o', join(work, 'key.txt')], { stdio: 'ignore' })
  publicKey = execFileSync('age-keygen', ['-y', join(work, 'key.txt')], { encoding: 'utf8' }).trim()
}, 60_000)
afterAll(() => rmSync(work, { recursive: true, force: true }))
beforeEach(() => {
  rmSync(join(work, 'someone'), { recursive: true, force: true })
  mkdirSync(repo, { recursive: true })
  execFileSync('git', ['init', '--quiet', '--bare', '-b', 'main', repo])
})

/** Git goes to the folder here instead of to GitHub. */
const gitSettings = {
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: `url.${work}/.insteadOf`,
  GIT_CONFIG_VALUE_0: 'git@github.com:',
  GIT_AUTHOR_NAME: 'owner',
  GIT_AUTHOR_EMAIL: 'owner@example.test',
  GIT_COMMITTER_NAME: 'owner',
  GIT_COMMITTER_EMAIL: 'owner@example.test',
}
Object.assign(process.env, gitSettings)

const foldersLeft = () => readdirSync('/tmp').filter((name) => name.startsWith('goalwren-backup.'))

/** Runs the job as GitHub does. */
function job(changes: Record<string, string> = {}) {
  const { status, stdout, stderr } = spawnSync('node', [join(here, '../src/main.ts')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      NODE_OPTIONS: `--import=${join(here, 'fake-github.ts')}`,
      GITHUB_SAYS: '401',
      GITHUB_REPOSITORY: 'someone/app',
      SUPABASE_DB_URL: `postgresql://goalwren_backup@${socket}/goalwren`,
      BACKUP_PUBLIC_KEY: publicKey,
      BACKUP_REPO: 'someone/copies',
      BACKUP_DEPLOY_KEY: 'not used here',
      ...changes,
    },
  })
  const log = stdout + stderr
  // The log is public. Nothing of a user, no address, no key, no count of rows.
  expect(log).not.toMatch(
    /example\.test|Person|person|Task|made\.up|quoted|goalwren_backup|not used here/,
  )
  expect(log).not.toContain(process.env.PGHOST)
  expect(foldersLeft()).toEqual([])
  return { ok: status === 0, log }
}

const lines = (text: string) => text.split('\n').sort()

/** Programs of Postgres, with one of them replaced. */
function withFake(name: string, script: string) {
  const bin = mkdtempSync(join(work, 'bin.'))
  const real = program('')
  for (const file of readdirSync(real)) {
    if (file !== name) execFileSync('ln', ['-s', join(real, file), join(bin, file)])
  }
  writeFileSync(join(bin, name), `#!/usr/bin/env bash\nreal=${join(real, name)}\n${script}\n`)
  chmodSync(join(bin, name), 0o755)
  chmodSync(bin, 0o755)
  chmodSync(work, 0o755)
  return { PG_BIN: bin }
}

const opened = () => {
  const folder = mkdtempSync(join(work, 'opened.'))
  const [name = ''] = git('ls-tree', '--name-only', 'main').split('\n').slice(-1)
  const locked = execFileSync('git', ['show', `main:${name}`], { cwd: repo, maxBuffer: 1e9 })
  expect(locked.includes('example.test')).toBe(false)
  writeFileSync(join(folder, 'locked'), locked)
  const packed = join(folder, 'copy.tar.gz')
  execFileSync('age', ['-d', '-i', join(work, 'key.txt'), '-o', packed, join(folder, 'locked')])
  execFileSync('tar', ['-xf', packed, '-C', folder])
  return folder
}

it('makes a copy that the private key opens and that brings back everything', async () => {
  const before = psql('select sum(n_tup_ins + n_tup_upd + n_tup_del) from pg_stat_user_tables')
  const { ok, log } = job()
  expect(log).toContain('every table matches')
  expect(log).toContain('There are 1 copies')
  expect(ok).toBe(true)
  expect(psql('select sum(n_tup_ins + n_tup_upd + n_tup_del) from pg_stat_user_tables')).toBe(
    before,
  )

  const folder = opened()
  expect(readdirSync(folder).filter((name) => name.endsWith('.sql'))).toEqual([
    ...['0-roles.sql', '1-tables.sql', '2-accounts.sql', '3-data.sql', '4-rules.sql', '5-jobs.sql'],
    ...['6-check.sql', 'restore.sql'],
  ])

  // The real restore, as the owner would do it, into something like a new project.
  const server = await startServer(
    join(work, 'new-project'),
    '-c shared_preload_libraries=pg_cron -c cron.database_name=trial -c cron.use_background_workers=on',
  )
  try {
    const roles = psql(
      "select rolname from pg_roles where rolname !~ '^pg_' and rolname <> 'goalwren_backup'",
    )
    const auth = join(work, 'auth.sql')
    execFileSync(program('pg_dump'), ['--section=pre-data', '--schema=auth', `--file=${auth}`])
    await likeNewProject(server, { roles: roles.split('\n'), auth, counts: new Map() })
    // Supabase lets `postgres` do this.
    psql('alter role postgres superuser', server.env)
    const asOwner = { ...server.env, PGUSER: 'postgres' }
    const restore = () =>
      spawnSync('psql', ['-X', '-f', join(folder, 'restore.sql')], {
        encoding: 'utf8',
        env: { ...process.env, ...asOwner },
      })
    const first = restore()
    expect(first.stderr).toBe('')
    expect(first.stdout.trim()).toBe('Restored. Every table has all of its rows.')

    for (const sql of [
      "select md5(string_agg(t::text, e'\\n' order by id)) from public.tasks t",
      "select md5(string_agg(t::text, e'\\n' order by id)) from auth.users t",
      "select md5(string_agg(t::text, e'\\n' order by id)) from auth.identities t",
      "select md5(string_agg(t::text, e'\\n' order by user_id, change_id)) from private.applied_changes t",
      'select jobname, schedule, command, username from cron.job',
      'select tablename from pg_publication_tables',
      "select defaclnamespace::regnamespace, defaclobjtype, defaclacl from pg_default_acl where defaclrole = 'postgres'::regrole order by 1, 2",
      "select oid::regprocedure, proacl, prosecdef, proowner::regrole from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)",
      `select relname, coalesce(relacl, acldefault(case relkind when 'S' then 's' else 'r' end::"char", relowner)), relrowsecurity, relowner::regrole from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace)`,
      "select conname, contype, conrelid::regclass, condeferrable, convalidated from pg_constraint where connamespace::regnamespace::text in ('public', 'private') order by 1, 2",
      "select attrelid::regclass, attname, attstattarget from pg_attribute where attnum > 0 and attstattarget >= 0 and attrelid::regclass::text !~ '^(pg_|cron|auth)'",
      "select schemaname, tablename, policyname, roles, qual from pg_policies where schemaname = 'public' order by 1, 2, 3",
    ]) {
      expect(lines(psql(sql, asOwner)), sql).toEqual(lines(psql(sql)))
    }
    expect(
      psql(
        'select count(*) from public.user_sync where cardinality(restores) <> 1 or restored_rev <> rev',
        asOwner,
      ),
    ).toBe('0')

    // A project that already holds something is never written over.
    const second = restore()
    expect(second.status).not.toBe(0)
    expect(second.stderr).toContain('This project is not empty')
  } finally {
    await server.stop()
  }
})

it('the login of the job can read the sign-in tables, and change nothing', () => {
  const asJob = (sql: string) =>
    spawnSync('psql', ['-XqAt', '-c', sql], {
      encoding: 'utf8',
      env: { ...process.env, PGUSER: 'goalwren_backup' },
    })
  expect(asJob('select count(*) from auth.users').stdout.trim()).toBe('3')
  expect(asJob('select count(*) from public.tasks').stdout.trim()).toBe('120')
  for (const begin of ['', 'set default_transaction_read_only = off; ']) {
    expect(asJob(`${begin}delete from public.tasks`).stderr).toMatch(
      /read-only transaction|permission denied/,
    )
    expect(asJob(`${begin}update auth.users set email = null`).stderr).toMatch(
      /read-only transaction|permission denied/,
    )
  }
})

it.each([
  ['row is missing', `sed -i '/"email": "person2@/d' "$file"`, "can't be restored (6-check.sql"],
  ['file breaks off', `truncate -s 300 "$file"`, "can't be restored"],
])('a copy where a %s is never stored', (_, damage, words) => {
  const fake = withFake(
    'pg_dump',
    `"$real" "$@" || exit
     for arg in "$@"; do case "$arg" in --file=*2-accounts.sql) file=\${arg#--file=}; ${damage};; esac; done`,
  )
  const { ok, log } = job(fake)
  expect(ok).toBe(false)
  expect(log).toContain(words)
  expect(git('for-each-ref')).toBe('')
})

it('counts by itself too, not only with the check inside the copy', () => {
  const fake = withFake(
    'psql',
    `case "$*" in *restore.sql*) "$real" "$@" || exit; "$real" -Xqc 'delete from public.activity; delete from public.tasks where rev < 20';; *) exec "$real" "$@";; esac`,
  )
  const { ok, log } = job(fake)
  expect(ok).toBe(false)
  expect(log).toContain("doesn't match")
})

it('says why when the database is out of reach or refuses', () => {
  const nowhere = job({ SUPABASE_DB_URL: 'postgresql://someone@%2Ftmp%2Fnothing-here/goalwren' })
  expect(nowhere).toMatchObject({ ok: false, log: expect.stringContaining('It does not answer') })
  const stranger = job({ SUPABASE_DB_URL: `postgresql://authenticated@${socket}/goalwren` })
  expect(stranger).toMatchObject({ ok: false, log: expect.stringContaining('could not be read') })
  const little = job({ SUPABASE_DB_URL: `postgresql://supabase_read_only_user@${socket}/goalwren` })
  expect(little).toMatchObject({
    ok: false,
    log: expect.stringContaining('may not read everything'),
  })
})

it('refuses an empty database, so that it can never push out good copies', () => {
  psql('create database empty')
  psql('create schema auth; create table auth.users (id uuid)', { PGDATABASE: 'empty' })
  expect(job({ SUPABASE_DB_URL: `postgresql://supabase_admin@${socket}/empty` })).toMatchObject({
    ok: false,
    log: expect.stringContaining('has no accounts'),
  })
})

it.each([
  [
    'a private key where the public one belongs',
    { BACKUP_PUBLIC_KEY: 'AGE-SECRET-KEY-1ABC' },
    'PRIVATE key',
  ],
  ['this repo as the target', { BACKUP_REPO: 'Someone/App' }, 'is this repo'],
  ['a public target', { GITHUB_SAYS: '200' }, 'PUBLIC'],
  ['a repo that is not there', { BACKUP_REPO: 'someone/else' }, "can't be reached"],
])('stops before reading anything: %s', (_, changes, words) => {
  const { ok, log } = job(changes)
  expect(ok).toBe(false)
  expect(log).toContain(words)
  expect(log).not.toContain('was read')
  expect(log).not.toContain('SECRET-KEY')
})

it('says so when it cannot tell whether the target is private', () => {
  const { ok, log } = job({ GITHUB_SAYS: '204' })
  expect(log).toContain('::warning::')
  expect(ok).toBe(true)
}, 90_000)

it('a refused push loses none of the older copies', () => {
  expect(job().ok).toBe(true)
  const before = git('rev-parse', 'main')
  const hook = join(repo, 'hooks/pre-receive')
  writeFileSync(hook, '#!/bin/sh\nexit 1\n')
  chmodSync(hook, 0o755)
  const { ok, log } = job()
  expect(ok).toBe(false)
  expect(log).toContain('The older ones are still there')
  expect(git('rev-parse', 'main')).toBe(before)
})

it('leaves a repo alone that holds something else', () => {
  const other = join(work, 'other')
  rmSync(other, { recursive: true, force: true })
  execFileSync('git', ['clone', '--quiet', repo, other], { stdio: 'ignore' })
  writeFileSync(join(other, 'thesis.txt'), 'mine')
  execFileSync('git', ['add', '.'], { cwd: other })
  execFileSync('git', ['commit', '--quiet', '-m', 'Mine'], { cwd: other })
  execFileSync('git', ['push', '--quiet', 'origin', 'HEAD:main'], { cwd: other })
  const { ok, log } = job()
  expect(ok).toBe(false)
  expect(log).toContain('something else than copies')
  expect(git('ls-tree', '--name-only', 'main')).toBe('thesis.txt')
})

it('over 120 nights there is one commit without a parent, and the repo stays small', async () => {
  const file = join(work, 'locked')
  const first = Date.parse('2026-12-30T02:17:00Z')
  let copies: string[] = []
  for (let night = 0; night < 120; night++) {
    const tonight = new Date(first + night * 86_400_000)
    writeFileSync(file, `night ${night}`)
    const mine = mkdtempSync(join(work, 'night.'))
    const store = openStore('someone/copies', 'not used here', mine)
    // `check` asks GitHub, which has no part here.
    globalThis.fetch = async () => new Response(null, { status: 401 })
    await store.check()
    copies = await store.add(file, nameFor(tonight), tonight)
    rmSync(mine, { recursive: true })
    expect(git('log', '--format=%an, %cn, parents: %p', 'main')).toBe(
      'ennefriday, ennefriday, parents:',
    )
  }
  expect(copies).toHaveLength(17)
  expect(git('ls-tree', '--name-only', 'main').split('\n')).toEqual(['README.md', ...copies])
  expect(git('show', `main:${copies[0]}`)).toBe('night 33')
  expect(git('show', `main:${copies.at(-1)}`)).toBe('night 119')
  // What no copy needs any more is in nothing that can be fetched.
  git('gc', '--quiet', '--prune=now')
  expect(git('count-objects', '-v')).toMatch(/in-pack: 20\n/)
}, 120_000)
