/** The two functions of the database that the Worker's secret opens. See supabase/README.md. */
import type { Env } from './env'
import { codeOf, patience, Stop } from './log'

export interface Slot {
  type: string
  id?: string
  day?: string
  time?: string
}

export interface Item {
  /** The number of the notification. */
  id: number
  at: string
  title: string
  body: string
  category: string
  buttons?: string
  slots: Slot[]
}

/** What one device should get now. */
export interface Job {
  lease: string
  user: string
  platform: string
  token: string
  /** One push each. */
  show: Item[]
  /** Done on another device. One push for all. */
  clear: Slot[]
}

export interface JobResult {
  lease: string
  /** Finished with: sent, or never going to work. */
  shown: Pick<Item, 'id' | 'at'>[]
  cleared: Slot[]
  /** The token reaches nobody any more. */
  gone: boolean
  /** Something in it should be tried again. */
  retry: boolean
}

export async function takePushes(env: Env, most: number): Promise<Job[]> {
  const response = await call(env, 'take_pushes', {
    max_pushes: most,
    platforms: ['android', 'web'],
  })
  return response.json<Job[]>()
}

export async function reportPushes(env: Env, results: JobResult[]): Promise<void> {
  const response = await call(env, 'report_pushes', { results })
  await response.body?.cancel()
}

async function call({ SUPABASE_URL, SUPABASE_KEY, PUSH_SECRET }: Env, name: string, args: object) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ secret: PUSH_SECRET?.trim(), ...args }),
    signal: patience(),
  }).catch(() => {
    throw new Stop('Supabase could not be reached.', 'NETWORK')
  })
  if (response.ok) return response
  const problem = await response.json<{ code?: unknown }>().catch(() => null)
  const code = codeOf(problem?.code, `HTTP_${response.status}`)
  if (code === '28000') throw new Stop('Supabase does not accept PUSH_SECRET.', code)
  if (code === 'PGRST202') throw new Stop('Supabase has no push functions yet.', code)
  throw new Stop('Supabase answered with an error.', code)
}
