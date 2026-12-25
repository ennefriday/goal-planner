import { expect, it, vi } from 'vitest'
import { pushServer } from './push'
import type { SupabaseLike } from './supabase'

const DEVICE = '11111111-1111-4111-8111-111111111111'
const server = (rpc: SupabaseLike['rpc']) => pushServer(async () => ({ rpc }) as SupabaseLike)
const answers = (message: string, status: number) =>
  server(async () => ({ data: null, error: { message }, status }))

it('saves as this phone', async () => {
  const rpc = vi.fn(async () => ({ data: null, error: null }))
  expect(await server(rpc).save(DEVICE, 'token', [])).toBe('done')
  expect(rpc).toHaveBeenCalledWith('save_push_plan', {
    device: DEVICE,
    platform: 'android',
    token: 'token',
    items: [],
  })
  await pushServer(async () => ({ rpc }) as unknown as SupabaseLike, 'web').save(
    DEVICE,
    'token',
    [],
  )
  expect(rpc).toHaveBeenLastCalledWith(
    'save_push_plan',
    expect.objectContaining({ platform: 'web' }),
  )
})

it.each([
  ['bad_device', 400, 'refused'],
  ['bad_items', 400, 'refused'],
  ['too_large', 400, 'refused'],
  ['too_often', 429, 'too_often'],
  ['not_signed_in', 403, 'failed'],
  ['account_gone', 403, 'failed'],
  // The database is older than the app.
  ['Could not find the function', 404, 'failed'],
])('reads %s with status %i as %s', async (message, status, expected) => {
  expect(await answers(message, status).save(DEVICE, 'token', [])).toBe(expected)
})

it('never throws without a connection', async () => {
  const offline = pushServer(async () => {
    throw new TypeError('offline')
  })
  expect(await offline.drop(DEVICE)).toBe('failed')
  expect(await offline.tell(DEVICE, [{ type: 'habit', day: '2026-12-23' }])).toBe('failed')
})

it('tells at most 100 things in one call, and stops when one fails', async () => {
  const sizes: number[] = []
  const rpc = async (_: string, args: Record<string, unknown>) => {
    sizes.push((args.done as unknown[]).length)
    const error = sizes.length === 4 ? { message: 'too_often' } : null
    return { data: 1, error, status: error ? 429 : 200 }
  }
  const done = Array.from({ length: 250 }, (_, n) => ({ type: 'task' as const, id: `${n}` }))
  expect(await server(rpc).tell(DEVICE, done)).toBe('done')
  expect(sizes).toEqual([100, 100, 50])
  expect(await server(rpc).tell(DEVICE, done)).toBe('too_often')
  expect(sizes).toHaveLength(4)
})
