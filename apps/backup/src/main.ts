/**
 * The nightly copy: read, try, lock, store. Told what to do by SUPABASE_DB_URL, BACKUP_PUBLIC_KEY, BACKUP_REPO and
 * BACKUP_DEPLOY_KEY. The log is public, so it says which step failed and never what was in it.
 */
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { connection } from './address.ts'
import { dump } from './database.ts'
import { checkKey, lock } from './lock.ts'
import { nameFor } from './retention.ts'
import { Problem } from './run.ts'
import { openStore } from './store.ts'
import { tryOut } from './trial.ts'

const RESTORE = new URL('../restore/restore.sql', import.meta.url).pathname

let step = 'checking the settings'

async function backup(work: string): Promise<void> {
  const need = (name: string) => {
    const value = process.env[name]
    if (!value?.trim()) throw new Problem(`${name} is not set.`)
    return value
  }
  // All of this first, so that a mistake in the settings shows before anything is read.
  const env = connection(need('SUPABASE_DB_URL'))
  const key = checkKey(need('BACKUP_PUBLIC_KEY'))
  const store = openStore(need('BACKUP_REPO'), need('BACKUP_DEPLOY_KEY'), work)
  const { known } = await store.check()
  if (known === 'private') console.log('The backup repo is private.')
  else {
    console.log(
      '::warning::Whether the backup repo is private could not be checked. Please look. The copy itself is locked.',
    )
  }

  step = 'reading the database'
  const tonight = new Date()
  const folder = join(work, 'copy')
  await mkdir(folder)
  const database = await dump(env, folder)
  await copyFile(RESTORE, join(folder, 'restore.sql'))
  console.log('The database was read.')
  step = 'trying the copy'
  await tryOut(folder, work, database)
  console.log('The copy was restored into an empty database, and every table matches.')

  step = 'locking the copy'
  const name = nameFor(tonight)
  await lock(folder, key, join(work, name))
  console.log('The copy is locked.')
  step = 'storing the copy'
  const copies = await store.add(join(work, name), name, tonight)
  console.log(
    `Stored. There are ${copies.length} copies, the oldest from ${copies[0]?.slice(9, 19)}.`,
  )
}

process.umask(0o077)
// A short path: Postgres allows about 100 characters for the one to its socket.
const work = await mkdtemp('/tmp/goalwren-backup.')
const clean = () => rm(work, { recursive: true, force: true })
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => void clean().finally(() => process.exit(1)))
}
try {
  await backup(work)
} catch (error) {
  // Anything unexpected could quote what it was working on, so only its kind is told.
  const { name = 'Error' } = error as Error
  const words =
    error instanceof Problem ? error.message : `Something unexpected happened (${name}).`
  console.log(`::error title=Backup failed while ${step}::${words}`)
  process.exitCode = 1
} finally {
  await clean()
}
