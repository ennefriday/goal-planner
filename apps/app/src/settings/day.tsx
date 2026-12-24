import { useData, useLive } from '@goalwren/data/react'
import { Chips, Loading, SegmentedControl, Skeleton } from '@goalwren/ui/components'
import { useWishes } from '../wishes'
import { dayEndExample, endWords } from './words'

const WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
] as const
const ENDS = [0, 60, 120, 180, 240, 300]

/** When the user's week starts and their day ends. Each choice applies at once. */
export function DayPage() {
  const data = useData()
  const { value: saved, error } = useLive((data) => data.profile.get(), [])
  const { wishes, ask } = useWishes<string>(saved)
  if (error) return <p role="alert">These settings couldn’t open. Reloading usually fixes it.</p>
  if (!saved) {
    return (
      <Loading label="Opening your day">
        <Skeleton shape="row" />
      </Loading>
    )
  }
  const week = (wishes.week?.value ?? saved.weekStart) as 'monday' | 'sunday'
  const end = Number(wishes.end?.value ?? saved.dayEndsAt)
  return (
    <div className="flex flex-col gap-8">
      <div>
        <SegmentedControl
          label="First day of the week"
          options={WEEK}
          value={week}
          onChange={(weekStart) =>
            void ask('week', weekStart, () => data.profile.update({ weekStart }))
          }
        />
        <p key={week} role="status" className="animate-fade-in pt-2 text-label text-muted">
          Weekly habits count {week === 'monday' ? 'Monday to Sunday' : 'Sunday to Saturday'}. Past
          weeks stay as they were.
        </p>
      </div>
      <div>
        <Chips
          label="A day ends at"
          equal
          options={ENDS.map((minutes) => ({ value: String(minutes), label: endWords(minutes) }))}
          value={String(end)}
          onChange={(value) =>
            void ask('end', value, () => data.profile.update({ dayEndsAt: Number(value) }))
          }
        />
        <p key={end} role="status" className="animate-fade-in pt-2 text-label text-muted">
          {dayEndExample(end)}
        </p>
      </div>
    </div>
  )
}
