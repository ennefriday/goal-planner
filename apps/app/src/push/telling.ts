import type { Data, PushServer, Sync } from '@goalwren/data'
import { deviceId } from './device'

type Changes = Parameters<Parameters<Sync['onSent']>[0]>[0]

/** One call at a time. What is sent meanwhile goes together in the next. A call that fails is let go. */
export function startTelling(
  sync: Pick<Sync, 'onSent'>,
  data: Pick<Data, 'stoppedBy'> & { devices: Pick<Data['devices'], 'hasOtherReached'> },
  server: Pick<PushServer, 'tell'>,
): () => void {
  let waiting: Changes[number][] = []
  let busy = false

  async function tell() {
    while (waiting.length > 0) {
      const changes = waiting
      waiting = []
      if (!(await data.devices.hasOtherReached(deviceId()))) continue
      const over = await data.stoppedBy(changes)
      if (over.length > 0) await server.tell(deviceId(), over)
    }
  }

  return sync.onSent((changes) => {
    waiting.push(...changes)
    if (busy) return
    busy = true
    tell()
      .catch((error) => console.warn('Push', error))
      .finally(() => {
        busy = false
      })
  })
}
