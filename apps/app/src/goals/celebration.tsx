import type { GoalDetails } from '@goalwren/data'
import { countWords, type Day, dayOf, daysBetween } from '@goalwren/domain'
import { Button, Sheet } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { areaOf } from '../habits/area'

type CelebrationProps = {
  details: GoalDetails
  today: Day
  open: boolean
  onClose: () => void
  onUndo: () => void
}

/** The goal fills with its colour, once, as a finished tile does. Then it waits for a tap. */
export function Celebration({ details, today, open, onClose, onUndo }: CelebrationProps) {
  const { goal } = details
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const from = goal.startDate ?? dayOf(new Date(goal.createdAt), zone)
  const days = daysBetween(from, today) + 1
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="You reached your goal"
      footer={
        <>
          <Button onClick={onClose}>Done</Button>
          <Button variant="quiet" onClick={onUndo}>
            Undo
          </Button>
        </>
      }
    >
      <div
        data-area={areaOf(details.area).area}
        className="relative isolate mb-2 flex min-h-39.5 flex-col justify-between gap-6 overflow-hidden rounded-lg bg-area-tint p-pad-md text-on-area"
      >
        <span aria-hidden className="fill -z-1 absolute inset-0 animate-reward-fill bg-area" />
        <Check aria-hidden className="size-12 animate-reward-tick self-end" strokeWidth={2.8} />
        <div>
          <p className="break-words font-extrabold text-heading leading-tight">{goal.title}</p>
          {days > 1 && <p className="pt-1 font-semibold">In {countWords(days, 'day')}</p>}
        </div>
      </div>
    </Sheet>
  )
}
