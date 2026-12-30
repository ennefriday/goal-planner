/** An empty Postgres of its own, with nothing listening on the network. */
import { chmod, chown, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { program } from './database.ts'
import { must, run } from './run.ts'

const FAILURE = 'The empty database for the trial did not start.'

export interface Server {
  /** Connects as its superuser. */
  env: { PGHOST: string; PGDATABASE: string; PGUSER: string }
  stop(): Promise<void>
}

export async function startServer(home: string, settings = ''): Promise<Server> {
  await mkdir(home, { mode: 0o700 })
  // Postgres refuses to run as root.
  const root = process.getuid?.() === 0
  const asPostgres = (name: string, args: string[]) => {
    const [command, before]: [string, string[]] = root
      ? ['runuser', ['-u', 'postgres', '--', program(name)]]
      : [program(name), []]
    return [command, [...before, ...args], { cwd: '/' }] as const
  }
  if (root) {
    await chmod(dirname(home), 0o711)
    const id = async (flag: string) => Number(await must(FAILURE, 'id', [flag, 'postgres']))
    await chown(home, await id('-u'), await id('-g'))
  }

  const data = join(home, 'data')
  const env = { PGHOST: home, PGDATABASE: 'trial', PGUSER: 'trial_owner' }
  const options = `-c listen_addresses='' -c unix_socket_directories='${home}' -c fsync=off ${settings}`
  await must(
    FAILURE,
    ...asPostgres('initdb', [
      '-D',
      data,
      '-U',
      env.PGUSER,
      '-A',
      'trust',
      '-E',
      'UTF8',
      '--locale=C',
    ]),
  )
  await must(
    FAILURE,
    ...asPostgres('pg_ctl', ['-D', data, '-l', join(home, 'log'), '-w', '-o', options, 'start']),
  )
  const stop = async () => {
    await run(...asPostgres('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']))
  }
  const made = await run(program('createdb'), ['trial'], {
    env: { ...env, PGDATABASE: 'postgres' },
  })
  if (!made.ok) {
    await stop()
    await must(FAILURE, 'false', [])
  }
  return { env, stop }
}
