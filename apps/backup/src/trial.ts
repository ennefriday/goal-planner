/** Tries a copy at once: puts it into an empty Postgres of its own, and counts what arrived. */
import { join } from 'node:path'
import { countRows, type Database, program, Session } from './database.ts'
import { Problem, run } from './run.ts'
import { type Server, startServer } from './server.ts'

/** What a new Supabase project has before anything is put into it. */
export async function likeNewProject({ env }: Server, { roles, auth }: Database): Promise<void> {
  const others = roles.filter((role) => role !== 'postgres')
  const before = `
    ${roles.map((role) => `create role "${role}" nologin;`).join('\n')}
    alter role postgres login createdb createrole bypassrls;
    grant "${others.join('", "')}" to postgres with admin option;
    grant create on database trial to postgres;
    grant all on schema public to postgres with grant option;
    alter default privileges for role postgres in schema public
      grant all on tables to anon, authenticated, service_role;
    alter default privileges for role postgres in schema public
      grant all on sequences to anon, authenticated, service_role;
    alter default privileges for role postgres in schema public
      grant all on functions to anon, authenticated, service_role;
    create publication supabase_realtime;
    alter publication supabase_realtime owner to postgres;`
  // The copy leaves out Supabase's own rules for these tables. Ours point at this one.
  const after = `
    alter table auth.users add primary key (id);
    grant usage on schema auth to postgres;
    grant all on all tables in schema auth to postgres;`
  for (const what of [
    ['-c', before],
    ['-f', auth],
    ['-c', after],
  ]) {
    const { ok } = await run(program('psql'), ['-Xq', '-v', 'ON_ERROR_STOP=1', ...what], { env })
    if (!ok) throw new Problem('The empty database for the trial could not be set up.')
  }
}

/** Throws unless the copy in `folder` brings back exactly what `database` had. */
export async function tryOut(folder: string, work: string, database: Database): Promise<void> {
  const server = await startServer(join(work, 'trial'))
  try {
    await likeNewProject(server, database)
    const { ok, complaint } = await run(
      program('psql'),
      [
        ...['-Xq', '-v', 'VERBOSITY=sqlstate', '-v', 'without_clock=1'],
        ...['-f', join(folder, 'restore.sql')],
      ],
      { env: { ...server.env, PGUSER: 'postgres' } },
    )
    if (!ok) throw new Problem(`The copy can't be restored${placeOf(complaint)}.`)

    const session = new Session(server.env, 'The restored copy could not be read.')
    const arrived = await countRows(session).finally(() => session.close())
    const { counts } = database
    if (
      arrived.size !== counts.size ||
      [...counts].some(([name, count]) => arrived.get(name) !== count)
    ) {
      throw new Problem("The restored copy doesn't match the database.")
    }
  } finally {
    await server.stop()
  }
}

/** psql is told to give only the place and a code. The message itself could quote a row. */
function placeOf(complaint: string): string {
  const [, file, line, code] = /([\w-]+\.sql):(\d+): ERROR: {2}(\w{5})\b/.exec(complaint) ?? []
  return file ? ` (${file}, line ${line}, code ${code})` : ''
}
