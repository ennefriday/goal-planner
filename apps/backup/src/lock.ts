/** Locks a copy with the owner's public key. Only their private key, which is nowhere near GitHub, opens it. */
import { open, stat } from 'node:fs/promises'
import { must, Problem } from './run.ts'

/** GitHub takes no file over 100 MB. */
const MOST = 95_000_000
const HEADER = 'age-encryption.org/v1\n'

export function checkKey(key: string): string {
  const trimmed = key.trim()
  if (/^AGE-SECRET-KEY/i.test(trimmed)) {
    throw new Problem(
      'BACKUP_PUBLIC_KEY holds the PRIVATE key. Delete it there, make a new pair, and store only the public half.',
    )
  }
  if (!/^age1[0-9a-z]{58,}$/.test(trimmed)) {
    throw new Problem('BACKUP_PUBLIC_KEY is not a public key. It starts with age1.')
  }
  return trimmed
}

export async function lock(folder: string, key: string, file: string): Promise<void> {
  const packed = `${folder}.tar.gz`
  const failure = 'The copy could not be locked.'
  await must(failure, 'tar', ['-czf', packed, '-C', folder, '.'])
  await must(failure, 'age', ['--encrypt', '--recipient', key, '--output', file, packed])

  const locked = await open(file)
  const { buffer } = await locked.read(Buffer.alloc(HEADER.length), 0, HEADER.length, 0)
  await locked.close()
  if (buffer.toString() !== HEADER) throw new Problem(failure)
  if ((await stat(file)).size > MOST) {
    throw new Problem(
      'The locked copy is over 95 MB, and GitHub takes no file over 100 MB. It needs another place.',
    )
  }
}
