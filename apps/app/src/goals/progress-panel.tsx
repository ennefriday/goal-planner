import type { GoalDetails } from '@goalwren/data'
import { type Day, dayWords, progressWords } from '@goalwren/domain'
import { Button, cx, Roll } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { FillBar } from './fill-bar'
import { UpdateSheet } from './update-sheet'
import { Updates } from './updates'
import { lookOf } from './words'

type ProgressPanelProps = { details: GoalDetails; today: Day; onComplete: () => void }

/** How far the goal is, and how that is worked out. Solid once it is completed. */
export function ProgressPanel({ details, today, onComplete }: ProgressPanelProps) {
  const { goal, progress, measure, counts, completedOn } = details
  const [updating, setUpdating] = useState({ open: false, key: 0 })
  const look = lookOf(goal)
  const isDone = goal.status === 'completed'
  const canUpdate = look === 'open' && measure.mode !== 'steps'
  const { done, rule } = progressWords(measure, goal.numberUnit)

  return (
    <section aria-label="Progress" className="flex flex-col gap-4">
      <div
        className={cx(
          'flex flex-col gap-3 rounded-lg p-pad-md',
          isDone
            ? 'bg-area text-on-area'
            : look === 'resting'
              ? 'bg-surface text-muted'
              : 'bg-area-tint',
        )}
      >
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="font-extrabold text-heading leading-none">
            <Roll>
              {isDone ? 'Completed' : progress === null ? 'No steps yet' : `${progress}%`}
            </Roll>
          </p>
          {isDone && <Check aria-hidden className="size-9" strokeWidth={2.8} />}
          {canUpdate && (
            // At 100% the one thing left to do is to complete it.
            <Button
              variant={progress === 100 ? 'quiet' : 'primary'}
              onClick={() => setUpdating({ open: true, key: updating.key + 1 })}
            >
              Update
            </Button>
          )}
        </div>
        {!isDone && progress !== null && <FillBar value={progress} resting={look === 'resting'} />}
        <div>
          {isDone && completedOn ? (
            <p className="font-semibold">
              {dayWords(completedOn, { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          ) : progress === null ? (
            <p>
              {counts.habits > 0
                ? 'Habits don’t count here. Add a task or a milestone to see progress.'
                : 'This fills in as you finish tasks and milestones.'}
            </p>
          ) : (
            <>
              <p className="font-semibold">
                <Roll>{done}</Roll>
              </p>
              {rule && <p className="text-label">{rule}</p>}
            </>
          )}
        </div>
        {progress === 100 && look === 'open' && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-bg border-t-2 pt-4">
            <p className="font-bold">Ready to call it done?</p>
            <Button icon={Check} onClick={onComplete}>
              Complete goal
            </Button>
          </div>
        )}
      </div>
      {measure.mode === 'number' && <Updates details={details} today={today} />}
      <UpdateSheet
        key={updating.key}
        details={details}
        open={updating.open}
        onClose={() => setUpdating({ ...updating, open: false })}
      />
    </section>
  )
}
