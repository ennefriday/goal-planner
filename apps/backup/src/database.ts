/** Reading the real database. Everything here is read only, and shows one single moment. */
import { spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { reasonFor } from './address.ts'
import { environment, Problem, run } from './run.ts'

/** Ours. `auth` belongs to Supabase, which makes it anew in every project, so only these two of its tables are kept. */
const SCHEMAS = ['public', 'private', 'supabase_migrations']
const SIGN_IN = ['auth.users', 'auth.identities']
/** Every new project has these, and they can't be made or changed. As in Supabase's own `db dump`. */
const SUPABASES_ROLES =
  /^(anon|authenticated|authenticator|cli_login_.*|dashboard_user|pgbouncer|postgres|service_role|supabase_.*|pgsodium_key\w+|pgtle_admin|goalwren_backup)$/

/** Where Postgres' programs are: PG_BIN, or the newest installed version. */
export function program(name: string): string {
  if (process.env.PG_BIN) return join(process.env.PG_BIN, name)
  const root = '/usr/lib/postgresql'
  const newest = readdirSync(root)
    .sort((a, b) => Number(a) - Number(b))
    .at(-1)
  return join(root, newest ?? '', 'bin', name)
}

const failure = (step: string, complaint: string) =>
  new Problem([step, reasonFor(complaint)].filter(Boolean).join(' '))

/** One connection that stays open, so that every program sees the database as it was at one moment. */
export class Session {
  private readonly child
  private said = ''
  private complaint = ''
  private ended = false
  private heard = () => {}
  private readonly step: string

  constructor(env: Record<string, string>, step: string) {
    this.step = step
    this.child = spawn(program('psql'), ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-F', '\t'], {
      env: environment(env),
    })
    this.child.stdout.on('data', (part) => {
      this.said += part
      this.heard()
    })
    this.child.stderr.on('data', (part) => {
      this.complaint += part
    })
    // Without this, writing to a program that has just stopped would end this one too.
    this.child.stdin.on('error', () => {})
    const end = () => {
      this.ended = true
      this.heard()
    }
    this.child.on('error', end)
    this.child.on('close', end)
  }

  /** The rows of an answer, each split into its columns. */
  async ask(sql: string): Promise<string[][]> {
    const end = `end ${crypto.randomUUID()}\n`
    this.said = ''
    this.child.stdin.write(`${sql};\n\\echo ${end}`)
    while (!this.said.endsWith(end)) {
      if (this.ended) throw failure(this.step, this.complaint)
      await new Promise<void>((done) => {
        this.heard = done
      })
    }
    const rows = this.said.slice(0, -end.length).split('\n').slice(0, -1)
    return rows.map((row) => row.split('\t'))
  }

  close(): void {
    this.child.stdin.end()
  }
}

/** How many rows each table has that belongs into a copy. */
export async function countRows(session: Session): Promise<Map<string, string>> {
  await session.ask('set row_security = off') // Better an error than rows that are left out unseen
  const list = (names: string[]) => names.map((name) => `'${name}'`).join()
  const tables = await session.ask(
    `select format('%I.%I', schemaname, tablename) from pg_catalog.pg_tables
      where schemaname in (${list(SCHEMAS)}) or schemaname || '.' || tablename in (${list(SIGN_IN)})
      order by 1`,
  )
  const counts = await session.ask(
    tables.map(([name]) => `select '${name}', count(*) from ${name}`).join(' union all '),
  )
  return new Map(counts.map(([name = '', count = '']) => [name, count]))
}

export interface Database {
  /** The rows of each table at the moment of the copy. */
  counts: Map<string, string>
  /** Supabase's own roles in it. */
  roles: string[]
  /** A file with Supabase's `auth` tables, without their rows. */
  auth: string
}

/** Writes everything a restore needs into a folder. */
export async function dump(env: Record<string, string>, folder: string): Promise<Database> {
  const session = new Session(env, 'The database could not be read.')
  try {
    await session.ask('set default_transaction_read_only = on')
    await session.ask('set statement_timeout = 0')
    await session.ask('set idle_in_transaction_session_timeout = 0')
    await session.ask('begin isolation level repeatable read read only')
    const snapshot = (await session.ask('select pg_catalog.pg_export_snapshot()'))[0]?.[0] ?? ''
    const counts = await countRows(session)
    if (!Number(counts.get('auth.users'))) {
      throw new Problem(
        'The database has no accounts, so this is not the right one, or its data is lost.',
      )
    }

    const save = async (name: string, args: string[]) => {
      const file = join(folder, name)
      const { ok, complaint } = await run(
        program('pg_dump'),
        ['--no-password', `--snapshot=${snapshot}`, `--file=${file}`, ...args],
        { env },
      )
      if (!ok) throw failure('The copy could not be made.', complaint)
      return file
    }
    const ours = SCHEMAS.map((schema) => `--schema=${schema}`)
    for (const [name, section] of [
      ['1-tables.sql', 'pre-data'],
      ['4-rules.sql', 'post-data'],
    ] as const) {
      const file = await save(name, [`--section=${section}`, ...ours])
      await writeFile(file, forNewProject(await readFile(file, 'utf8')))
    }
    await save('2-accounts.sql', ['--data-only', ...SIGN_IN.map((table) => `--table=${table}`)])
    await save('3-data.sql', ['--section=data', ...ours])
    // Beside the copy, not in it. Only the trial needs it, because a bare Postgres has none.
    const auth = await save('../auth.sql', ['--section=pre-data', '--schema=auth'])

    const roles = await run(
      program('pg_dumpall'),
      ['--no-password', '--roles-only', '--no-role-passwords', '--no-comments'],
      { env },
    )
    if (!roles.ok) throw failure('The copy could not be made.', roles.complaint)
    await writeFile(join(folder, '0-roles.sql'), ownRoles(roles.out))
    await appendFile(join(folder, '4-rules.sql'), await announced(session))
    await writeFile(join(folder, '5-jobs.sql'), await jobs(session))
    await writeFile(join(folder, '6-check.sql'), check(counts))

    const names = await session.ask(
      "select rolname from pg_catalog.pg_roles where rolname !~ '^pg_' order by 1",
    )
    return { counts, roles: names.flat().filter((name) => SUPABASES_ROLES.test(name)), auth }
  } finally {
    session.close()
  }
}

/** Leaves out what every Supabase project already has, and what only Supabase itself may do. */
export function forNewProject(sql: string): string {
  const supabases =
    /^(COMMENT ON SCHEMA public|ALTER SCHEMA public|(GRANT|REVOKE) .* ON SCHEMA public|ALTER DEFAULT PRIVILEGES FOR ROLE (?!postgres )).*\n/gm
  return sql.replace(/^CREATE SCHEMA /gm, 'CREATE SCHEMA IF NOT EXISTS ').replace(supabases, '')
}

/** Only roles we made ourselves. Their passwords are not in it. */
export function ownRoles(sql: string): string {
  const about = /^(?:CREATE ROLE|ALTER ROLE|GRANT .* TO) "?(\w+)"?/
  return `${sql
    .split('\n')
    .filter((line) => !SUPABASES_ROLES.test(about.exec(line)?.[1] ?? 'postgres'))
    .map((line) => line.replace(/ (NOSUPERUSER|NOREPLICATION)\b/g, ''))
    .join('\n')}\n`
}

/** The tables whose changes Supabase tells to devices. A copy of single schemas doesn't say it. */
async function announced(session: Session): Promise<string> {
  const rows = await session.ask(
    `select format('alter publication supabase_realtime add table %I.%I;', schemaname, tablename)
      from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname in ('public', 'private') order by 1`,
  )
  return rows.map(([line]) => `${line}\n`).join('')
}

/** The jobs that the database's own clock runs. */
async function jobs(session: Session): Promise<string> {
  const [there] = await session.ask("select to_regclass('cron.job') is not null")
  if (there?.[0] !== 't') return ''
  const rows = await session.ask(
    `select format('select cron.schedule(%L, %L, %L);', jobname, schedule, command) from cron.job
      where active and jobname is not null order by jobname`,
  )
  return `${rows.map((row) => row.join('\t')).join('\n')}\n`
}

/** Counts again after a restore, and takes everything back if a row is missing. */
function check(counts: Map<string, string>): string {
  const rows = [...counts].map(([name, count]) => `      ('${name}', ${count})`).join(',\n')
  return `do $check$
declare
  t record;
  n bigint;
begin
  for t in select * from (values
${rows}
    ) as wanted (name, rows)
  loop
    execute 'select count(*) from ' || t.name into n;
    if n <> t.rows then
      raise exception 'Not everything arrived in %, so nothing was changed', t.name;
    end if;
  end loop;
end
$check$;
`
}
