import { pushServer } from '@goalwren/data'
import { useData, useToday } from '@goalwren/data/react'
import { connect } from '@goalwren/platform/auth'
import { platform } from '@goalwren/platform/device'
import { useEffect } from 'react'
import { useSession } from '../session/context'
import { deviceId } from './device'
import { startTelling } from './telling'

/** Nobody waits for this one, so it stays out of the way while the app opens. */
const AFTER_START = 5000

/**
 * Tells the account's other phones what was done here, so that they stop reminding. Every device does, also a computer.
 * Shows nothing.
 */
export function TellOthers() {
  const data = useData()
  const { sync } = useSession()
  const today = useToday()

  // biome-ignore lint/correctness/useExhaustiveDependencies: once more on each new day
  useEffect(() => {
    const timer = setTimeout(() => {
      data.devices
        .seen(deviceId(), platform(), __APP_VERSION__)
        .catch((error) => console.warn('Push', error))
    }, AFTER_START)
    return () => clearTimeout(timer)
  }, [data, today])

  useEffect(() => startTelling(sync, data, pushServer(connect)), [sync, data])
  return null
}
