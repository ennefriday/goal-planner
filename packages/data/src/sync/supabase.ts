/** The transport over a supabase-js client. Only the parts used here are described, so this needs no import. */
import type { WireRow } from '../wire'
import { type Transport, TransportError, type TransportProblem } from './transport'

interface Answer {
  data: unknown
  error: { message: string; code?: string } | null
  status?: number
}

interface Query extends PromiseLike<Answer> {
  is(column: string, value: null): Query
  gt(column: string, value: string): Query
  gte(column: string, value: string): Query
  order(column: string): Query
  limit(count: number): Query
}

interface Channel {
  on(
    type: 'postgres_changes',
    filter: { event: '*'; schema: string; table: string; filter: string },
    callback: (change: { new: { rev?: number } }) => void,
  ): Channel
  subscribe(callback: (status: string) => void): Channel
}

export interface SupabaseLike {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<Answer>
  from(table: string): { select(columns: string): Query }
  channel(name: string): Channel
  removeChannel(channel: Channel): unknown
}

/** The API gives at most this many rows at a time. */
const PAGE = 1000

/** `connect` gives the client. It is only called when there is something to do, and again if it failed. */
export function supabaseTransport(connect: () => Promise<SupabaseLike>, userId: string): Transport {
  const client = () =>
    connect().catch((error: unknown) => {
      throw new TransportError('failed', String(error))
    })
  return {
    apply: async (changes) => ask((await client()).rpc('apply_changes', { changes })),
    pull: async (since, max) => ask((await client()).rpc('pull_changes', { since, max_rows: max })),

    async latestRev() {
      const rows = await ask<{ rev: number }[]>((await client()).from('user_sync').select('rev'))
      return rows[0]?.rev ?? 0
    },

    room: async () => ask((await client()).rpc('account_room', {})),
    emptyTrash: async () => ask((await client()).rpc('empty_trash', {})),

    async read(table, fromDay) {
      const rows: WireRow[] = []
      for (;;) {
        let query = (await client()).from(table).select('*').is('purged_at', null)
        if (fromDay) query = query.gte('day', fromDay)
        const last = rows.at(-1)
        if (last) query = query.gt('id', last.id)
        const page = await ask<WireRow[]>(query.order('id').limit(PAGE))
        rows.push(...page)
        if (page.length < PAGE) return rows
      }
    },

    onRemoteChange(callback) {
      let stopped = false
      let leave = () => {}
      const listen = async () => {
        const connected = await client()
        if (stopped) return
        const channel = connected
          .channel(`sync-${userId}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'user_sync', filter: `user_id=eq.${userId}` },
            (change) => callback(change.new.rev),
          )
          // Connected, for the first time or again: something may have been missed meanwhile.
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') callback()
          })
        leave = () => void connected.removeChannel(channel)
      }
      // Without this the regular check still brings everything, only later.
      listen().catch((error) => console.warn('Sync', error))
      return () => {
        stopped = true
        leave()
      }
    },
  }
}

async function ask<T>(call: PromiseLike<Answer>): Promise<T> {
  const { data, error, status } = await call
  if (!error) return data as T
  throw new TransportError(problemOf(error.message, error.code ?? '', status), error.message)
}

function problemOf(message: string, code: string, status = 0): TransportProblem {
  if (message === 'account_gone') return 'account_gone'
  if (message === 'not_signed_in' || status === 401 || status === 403) return 'signed_out'
  // Postgres could not read the batch (class 22), the API could not parse it, or it was too big.
  if (code.startsWith('22') || code === 'PGRST102' || status === 413) return 'refused'
  return 'failed'
}
