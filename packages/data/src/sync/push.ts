/** The three push functions of the server. Their formats and errors are in supabase/README.md, "Push". */
import type { Over, ReminderSlot } from '@goalwren/domain'
import type { SupabaseLike } from './supabase'

/** One notification as the server keeps and sends it. */
export interface PushItem {
  id: number
  /** An ISO time. */
  at: string
  title: string
  body: string
  /** The channel on the phone. */
  category: string
  /** The set of buttons on the phone. */
  buttons?: string
  slots: readonly ReminderSlot[]
}

/**
 * - `done`
 * - `refused`    sending the same again won't help
 * - `too_often`  try again in an hour
 * - `failed`     no connection, no session, or a problem at the server. The next time may work
 */
export type PushAnswer = 'done' | 'refused' | 'too_often' | 'failed'

export interface PushServer {
  /** Replaces this phone's list. An empty one keeps the phone, so that it still hears what is done elsewhere. */
  save(device: string, token: string, items: readonly PushItem[]): Promise<PushAnswer>
  /** Removes this device, for signing out. */
  drop(device: string): Promise<PushAnswer>
  /** Tells the account's other phones what is over. */
  tell(device: string, done: readonly Over[]): Promise<PushAnswer>
}

/** The most that `tell_devices` takes at once. */
const MOST_TOLD = 100

/** `connect` gives the client. It is only called when there is something to do. `platform` is for saving. */
export function pushServer(
  connect: () => Promise<SupabaseLike>,
  platform: 'android' | 'web' = 'android',
): PushServer {
  async function call(name: string, args: Record<string, unknown>): Promise<PushAnswer> {
    try {
      const { error, status } = await (await connect()).rpc(name, args)
      if (!error) return 'done'
      const isRefused = ['bad_device', 'bad_items', 'too_large'].includes(error.message)
      return isRefused ? 'refused' : status === 429 ? 'too_often' : 'failed'
    } catch {
      return 'failed'
    }
  }
  return {
    save: (device, token, items) => call('save_push_plan', { device, platform, token, items }),
    drop: (device) => call('drop_push_plan', { device }),
    async tell(device, done) {
      for (let from = 0; from < done.length; from += MOST_TOLD) {
        const answer = await call('tell_devices', {
          device,
          done: done.slice(from, from + MOST_TOLD),
        })
        if (answer !== 'done') return answer
      }
      return 'done'
    },
  }
}
