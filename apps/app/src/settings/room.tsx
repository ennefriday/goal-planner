import { useSyncStatus } from '@goalwren/data/react'
import { fullness } from '@goalwren/domain'
import { ProgressBar } from '@goalwren/ui/components'
import { useSession } from '../session/context'
import { SubHeading } from './sub-heading'

/** How full the account is, in percent, or null while there is plenty of room. */
export function useFullness(): number | null {
  const { sync } = useSession()
  const { full, room } = useSyncStatus(sync)
  if (full) return 100
  return room && fullness(room)
}

/** Only here once it matters. */
export function RoomSection() {
  const percent = useFullness()
  if (percent === null) return null
  return (
    <section aria-labelledby="room-title" className="flex animate-fade-in flex-col gap-3 pb-7">
      <SubHeading id="room-title">Space</SubHeading>
      <ProgressBar
        label="How full your account is"
        value={percent}
        text={percent === 100 ? 'Full' : `${percent}% full`}
      />
      <p className="text-pretty text-muted">
        {percent === 100 && 'New things stay on this device until there is room. '}
        Delete what you don’t need, then empty the trash.
      </p>
    </section>
  )
}
