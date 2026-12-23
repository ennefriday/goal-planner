import { expect, it, vi } from 'vitest'
import { type SupabaseLike, supabaseTransport } from './supabase'

const rpcAnswering = (answer: { data?: unknown; error?: unknown; status?: number }) =>
  supabaseTransport(
    async () => ({ rpc: async () => ({ data: null, error: null, ...answer }) }) as never,
    'me',
  )

it.each([
  [{ error: { message: 'account_gone', code: '28000' }, status: 403 }, 'account_gone'],
  [{ error: { message: 'not_signed_in', code: '28000' }, status: 403 }, 'signed_out'],
  [{ error: { message: 'JWT expired', code: 'PGRST303' }, status: 401 }, 'signed_out'],
  [{ error: { message: 'batch_too_large', code: '22023' }, status: 400 }, 'refused'],
  [{ error: { message: 'unsupported Unicode escape', code: '22P05' }, status: 400 }, 'refused'],
  [{ error: { message: 'Too large' }, status: 413 }, 'refused'],
  [{ error: { message: 'deadlock detected', code: '40P01' }, status: 500 }, 'failed'],
  [{ error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 }, 'failed'],
])('%j means %s', async (answer, problem) => {
  await expect(rpcAnswering(answer).apply([])).rejects.toMatchObject({ problem })
})

it('reads a table page by page', async () => {
  const all = Array.from({ length: 2500 }, (_, n) => ({ id: String(n).padStart(5, '0'), rev: n }))
  const asked: string[] = []
  const from = (table: string) => {
    let after = ''
    const query = {
      is: () => query,
      gte: (column: string, value: string) => {
        asked.push(`${table}.${column} >= ${value}`)
        return query
      },
      gt: (_: string, value: string) => {
        after = value
        return query
      },
      order: () => query,
      limit: async (count: number) => ({
        data: all.filter((row) => row.id > after).slice(0, count),
        error: null,
      }),
    }
    return { select: () => query }
  }
  const { read } = supabaseTransport(async () => ({ from }) as never, 'me')
  expect(await read('habit_logs', '2026-12-01')).toEqual(all)
  expect(asked).toEqual(Array(3).fill('habit_logs.day >= 2026-12-01'))
})

it('hears about changes of this user only, and checks again after connecting', async () => {
  const removeChannel = vi.fn()
  const heard = vi.fn()
  let change: Parameters<ReturnType<SupabaseLike['channel']>['on']>[2] = () => {}
  let status = (_: string) => {}
  const filters: unknown[] = []
  const channel: ReturnType<SupabaseLike['channel']> = {
    on: (_, filter, callback) => {
      filters.push(filter)
      change = callback
      return channel
    },
    subscribe: (callback) => {
      status = callback
      return channel
    },
  }
  const client = { channel: () => channel, removeChannel } as unknown as SupabaseLike
  const stop = supabaseTransport(async () => client, 'me').onRemoteChange(heard)
  await vi.waitFor(() => expect(filters).toHaveLength(1))
  expect(filters).toEqual([
    { event: '*', schema: 'public', table: 'user_sync', filter: 'user_id=eq.me' },
  ])
  status('SUBSCRIBED')
  change({ new: { rev: 7 } })
  status('CHANNEL_ERROR')
  expect(heard.mock.calls).toEqual([[], [7]])
  stop()
  expect(removeChannel).toHaveBeenCalledWith(channel)
})

it('stopping before the client is there listens to nothing', async () => {
  const channel = vi.fn()
  let connected = (_: SupabaseLike) => {}
  const connecting = new Promise<SupabaseLike>((done) => {
    connected = done
  })
  supabaseTransport(() => connecting, 'me').onRemoteChange(vi.fn())()
  connected({ channel } as unknown as SupabaseLike)
  await connecting
  expect(channel).not.toHaveBeenCalled()
})

it('a client that could not load counts as no connection, and is asked for again', async () => {
  const connect = vi
    .fn<() => Promise<SupabaseLike>>()
    .mockRejectedValueOnce(new Error('No file'))
    .mockResolvedValue({ rpc: async () => ({ data: 'here', error: null }) } as never)
  const transport = supabaseTransport(connect, 'me')
  await expect(transport.pull(0, 1)).rejects.toMatchObject({ problem: 'failed' })
  expect(await transport.pull(0, 1)).toBe('here')
})
