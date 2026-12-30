import { Problem } from './run.ts'

const CERTIFICATE = new URL('supabase-ca.crt', import.meta.url).pathname
const ADDRESS = /^postgres(?:ql)?:\/\/([^:@/]+)(?::(.*))?@([^@/:?]+)(?::(\d+))?\/(\w+)(?:\?.*)?$/s

/** Settings for Postgres' own programs, from the address in the secret SUPABASE_DB_URL. */
export function connection(address: string): Record<string, string> {
  const parts = ADDRESS.exec(address.trim())
  if (!parts) throw new Problem('SUPABASE_DB_URL is not a whole database address.')
  const [, user = '', password = '', host = '', port = '5432', database = ''] = parts
  if (/^\[.*\]$/.test(password)) {
    throw new Problem('SUPABASE_DB_URL still has [YOUR-PASSWORD] in it, instead of the password.')
  }
  if (/^db\..*\.supabase\.co$/.test(host)) {
    throw new Problem(
      'SUPABASE_DB_URL is the direct address. It has to be the one of the session pooler.',
    )
  }
  if (port === '6543') {
    throw new Problem(
      'SUPABASE_DB_URL is the transaction pooler. It has to be the session pooler, port 5432.',
    )
  }
  return {
    PGUSER: decoded(user),
    PGPASSWORD: decoded(password),
    PGHOST: decoded(host),
    PGPORT: port,
    PGDATABASE: database,
    PGCONNECT_TIMEOUT: '30',
    // Only Supabase itself is trusted with the password, whatever is in between.
    PGSSLMODE: 'verify-full',
    PGSSLROOTCERT: CERTIFICATE,
  }
}

/** A password copied by hand may hold a % that means itself. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** Why the database said no, in our own words. Null when it is nothing known. */
export function reasonFor(complaint: string): string | null {
  const known: [RegExp, string][] = [
    [
      /authentication failed|tenant or user not found|no such user|SASL/i,
      'It does not accept the user or the password.',
    ],
    [
      /certificate|SSL error/i,
      'Its certificate is not the one of Supabase, so nothing was sent to it.',
    ],
    [
      /network is unreachable/i,
      'Its address needs IPv6, which GitHub does not have. Use the session pooler.',
    ],
    [/could not translate host name/i, 'No computer has this address.'],
    [/server version mismatch/i, 'It has a newer version of Postgres than this job.'],
    [/permission denied|row-level security/i, 'This user may not read everything.'],
    [
      /connection .*failed|could not connect|connection refused|server closed|terminat|timeout/is,
      'It does not answer.',
    ],
  ]
  return known.find(([pattern]) => pattern.test(complaint))?.[1] ?? null
}
