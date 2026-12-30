/** The real SQL behind the app's own Supabase transport, as a signed-in user would reach it. */
import { Pool, type PoolClient } from 'pg'
import { type SupabaseLike, supabaseTransport } from '../src/sync/supabase'
import type { TestServer } from '../src/testing/harness'
import type { WireRow } from '../src/wire'

/** Connects with the settings from run.sh. */
export const admin = new Pool({ max: 2 })
const api = new Pool({ user: 'authenticator', max: 4 })

export const closePools = () => Promise.all([admin.end(), api.end()])

/** Runs something the way Supabase's API does: in one transaction, as this user. */
async function asUser(user: string, run: (client: PoolClient) => Promise<unknown>) {
  const client = await api.connect()
  try {
    await client.query('begin')
    const claims = JSON.stringify({ sub: user, role: 'authenticated' })
    await client.query("select set_config('request.jwt.claims', $1, true)", [claims])
    await client.query('set local role authenticated')
    const data = await run(client)
    await client.query('commit')
    return { data, error: null, status: 200 }
  } catch (error) {
    await client.query('rollback')
    const { message, code } = error as { message: string; code?: string }
    return { data: null, error: { message, code }, status: 400 }
  } finally {
    client.release()
  }
}

/** The few parts of a supabase-js client that the transport uses, over plain Postgres. */
export function supabaseOver(user: string): SupabaseLike {
  return {
    rpc: (name, args) =>
      asUser(user, async (client) => {
        const names = Object.keys(args)
        const values = Object.values(args).map((value) =>
          typeof value === 'object' ? JSON.stringify(value) : value,
        )
        const list = names.map((arg, n) => `${arg} => $${n + 1}`).join(', ')
        const { rows } = await client.query(`select public.${name}(${list}) as answer`, values)
        return rows[0].answer
      }),
    from: (table) => ({
      select: () => {
        const where: string[] = []
        const values: string[] = []
        let end = ''
        const add = (column: string, sign: string, value: string) => {
          values.push(value)
          where.push(`"${column}" ${sign} $${values.length}`)
          return query
        }
        const send = () =>
          asUser(user, async (client) => {
            const filter = where.length ? `where ${where.join(' and ')}` : ''
            const sql = `select to_jsonb(t) as row from public.${table} t ${filter} ${end}`
            return (await client.query(sql, values)).rows.map(({ row }) => row)
          })
        const query: ReturnType<ReturnType<SupabaseLike['from']>['select']> = {
          is: (column) => {
            where.push(`"${column}" is null`)
            return query
          },
          gt: (column, value) => add(column, '>', value),
          gte: (column, value) => add(column, '>=', value),
          order: (column) => {
            end = `order by "${column}"`
            return query
          },
          limit: (count) => {
            end += ` limit ${count}`
            return query
          },
          // biome-ignore lint/suspicious/noThenProperty: a supabase-js query is awaited in the same way
          then: (done, failed) => send().then(done, failed),
        }
        return query
      },
    }),
    channel: () => {
      const channel: ReturnType<SupabaseLike['channel']> = {
        on: () => channel,
        subscribe: () => channel,
      }
      return channel
    },
    removeChannel: () => {},
  }
}

/** Everything a backup holds of one user, and a function that puts it back as a restore does. */
async function backup(user: string): Promise<() => Promise<void>> {
  const names = await admin.query<{ name: string }>(
    `select format('public.%I', table_name) as name from private.synced_tables
      union all select unnest('{public.user_sync, private.applied_changes, private.returned_texts, private.account_use}'::text[])`,
  )
  const tables = names.rows.map(({ name }) => name)
  const saved = new Map<string, string>()
  for (const table of tables) {
    const sql = `select coalesce(jsonb_agg(to_jsonb(t)), '[]')::text as rows from ${table} t where user_id = $1`
    saved.set(table, (await admin.query<{ rows: string }>(sql, [user])).rows[0]?.rows ?? '[]')
  }
  return async () => {
    const client = await admin.connect()
    try {
      await client.query('begin')
      // Only the rows themselves are put back. What triggers count is among them.
      await client.query('set local session_replication_role = replica')
      for (const table of tables)
        await client.query(`delete from ${table} where user_id = $1`, [user])
      for (const [table, rows] of saved) {
        await client.query(
          `insert into ${table} select * from jsonb_populate_recordset(null::${table}, $1)`,
          [rows],
        )
      }
      // As private.mark_restored() does for everybody.
      await client.query(
        `update public.user_sync set restores = restores || now(), restored_rev = least(restored_rev, rev)
          where user_id = $1`,
        [user],
      )
      await client.query('commit')
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
}

export const realServer = {
  backup,
  newUser: async () => {
    const id = crypto.randomUUID()
    await admin.query('insert into auth.users (id) values ($1)', [id])
    return id
  },
  transport: (user) => {
    const client = supabaseOver(user)
    return supabaseTransport(async () => client, user)
  },
  leaveRoom: async (user, bytes) => {
    const sql = 'update private.account_use set max_bytes = bytes + $2 where user_id = $1'
    await admin.query(sql, [user, bytes])
  },
  rows: async (user, table) => {
    const sql = `select to_jsonb(t) as row from public.${table} t where user_id = $1`
    return (await admin.query<{ row: WireRow }>(sql, [user])).rows.map(({ row }) => row)
  },
} satisfies TestServer
