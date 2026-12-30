import { expect, it } from 'vitest'
import { connection, reasonFor } from './address.ts'

const pooler = 'aws-0-eu-west-1.pooler.supabase.com'

it('reads the address of the session pooler', () => {
  expect(
    connection(` postgresql://goalwren_backup.abc:p%40ss@${pooler}:5432/postgres\n`),
  ).toMatchObject({
    PGUSER: 'goalwren_backup.abc',
    PGPASSWORD: 'p@ss',
    PGHOST: pooler,
    PGPORT: '5432',
    PGDATABASE: 'postgres',
    PGSSLMODE: 'verify-full',
  })
})

it('takes a password as it was pasted, with signs that would have to be written differently', () => {
  const password = 'a:b@c/d#e?100%'
  expect(connection(`postgres://postgres.abc:${password}@${pooler}/postgres`)).toMatchObject({
    PGPASSWORD: password,
    PGHOST: pooler,
  })
})

it.each([
  ['nothing sensible', 'https://supabase.com/dashboard', 'whole database address'],
  [
    'a password that was never filled in',
    `postgres://postgres.a:[YOUR-PASSWORD]@${pooler}:5432/postgres`,
    'YOUR-PASSWORD',
  ],
  [
    'the direct address',
    'postgres://postgres:x@db.abc.supabase.co:5432/postgres',
    'session pooler',
  ],
  ['the transaction pooler', `postgres://postgres.abc:x@${pooler}:6543/postgres`, 'port 5432'],
])('refuses %s without repeating it', (_, address, words) => {
  expect(() => connection(address)).toThrow(words)
  expect(() => connection(address)).not.toThrow(/abc|:x@/)
})

it('explains only what it knows, and never quotes', () => {
  expect(reasonFor('FATAL:  password authentication failed for user "postgres"')).toBe(
    'It does not accept the user or the password.',
  )
  expect(reasonFor('connection to server at "1.2.3.4", port 5432 failed: Connection refused')).toBe(
    'It does not answer.',
  )
  expect(reasonFor('ERROR: duplicate key (email)=(ada@example.test)')).toBeNull()
})
