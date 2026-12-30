/**
 * What happens when the account is full. The server refuses each change that adds something, one by one. Those stay in
 * the outbox, and go out again as soon as there is more room than when they were refused.
 */
import { fullness } from '@goalwren/domain'
import type { Database } from '../db'
import { retryFailed } from '../outbox'
import type { Room } from './transport'

/** The server's code for a change that would go over the limit. */
export const FULL = 'account_full'
/** Often enough while there is plenty of room. When it is nearly full, every sync asks. */
const LOOK_EVERY = 60 * 60_000

const free = ({ used, limit }: Room) => limit - used

/** `ask` gives null when the server couldn't say. Nothing else depends on the answer. */
export function roomFor(db: Database, now: () => number, ask: () => Promise<Room | null>) {
  const look = async () => {
    const room = await ask()
    if (room) await db.state.update('sync', { room: { ...room, at: now() } })
    return room
  }
  const isWaiting = async () =>
    (await db.outbox.filter(({ failed }) => failed?.code === FULL).count()) > 0

  return {
    look,
    /** Right after something was refused, before anything else makes room. */
    refused: async (): Promise<void> => {
      const room = await look()
      if (room) await db.state.update('sync', { noRoomWith: free(room) })
    },
    /** Before sending: puts back in line what may fit by now. */
    tryAgain: async (): Promise<void> => {
      const { room, noRoomWith } = (await db.state.get('sync')) ?? {}
      const isRoomier = !room || noRoomWith === undefined || free(room) > noRoomWith
      if (isRoomier && (await isWaiting())) await retryFailed(db, FULL)
    },
    /** After a sync. True when something that waits for room can go now. */
    check: async (): Promise<boolean> => {
      const { room: known, noRoomWith } = (await db.state.get('sync')) ?? {}
      const waits = await isWaiting()
      const isKnown = known && Math.abs(now() - known.at) < LOOK_EVERY && fullness(known) === null
      if (!waits && isKnown) return false
      const room = await look()
      return waits && room !== null && free(room) > (noRoomWith ?? Number.NEGATIVE_INFINITY)
    },
  }
}
