/** Checks the signature of a Windows update with nothing but Node. The format is minisign's, wrapped once more. */
import { createHash, createPublicKey, verify } from 'node:crypto'

const inner = (wrapped: string) =>
  Buffer.from(wrapped.trim(), 'base64').toString().trim().split('\n')

/** What Node needs in front of the 32 bytes of an Ed25519 key. */
const ED25519 = Buffer.from('302a300506032b6570032100', 'hex')
const COMMENT = 'trusted comment: '

type Signed = { installer: Uint8Array; signature: string; publicKey: string; version: string }

/** What is wrong with it, or null. The version is part of what was signed, so an old file can't pose as a new one. */
export function problemWith({ installer, signature, publicKey, version }: Signed): string | null {
  const key = Buffer.from(inner(publicKey)[1] ?? '', 'base64')
  const [, main = '', trusted = '', overall = ''] = inner(signature)
  const signed = Buffer.from(main, 'base64')
  if (key.length !== 42) return 'The public key in tauri.conf.json is not a whole one'
  // Two letters for the kind, eight bytes that name the key, then the key or the signature itself.
  if (signed.length !== 74 || signed.subarray(0, 2).toString() !== 'ED') return 'It is not signed'
  if (!signed.subarray(2, 10).equals(key.subarray(2, 10))) return 'It is signed with another key'

  const known = createPublicKey({
    key: Buffer.concat([ED25519, key.subarray(10)]),
    format: 'der',
    type: 'spki',
  })
  const hash = createHash('blake2b512').update(installer).digest()
  if (!verify(null, hash, known, signed.subarray(10))) return 'The file was changed after signing'
  const comment = trusted.trimEnd().slice(COMMENT.length)
  const both = Buffer.concat([signed.subarray(10), Buffer.from(comment)])
  if (!verify(null, both, known, Buffer.from(overall, 'base64')))
    return 'What the signature says about the file was changed'
  const named = comment.split('\t').find((part) => part.startsWith('version:'))
  return named === `version:${version}` ? null : `It was signed as ${named ?? 'no version'}`
}
