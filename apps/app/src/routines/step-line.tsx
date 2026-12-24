import type { RoutineStep } from '@goalwren/data'
import { cx } from '@goalwren/ui/components'

type StepLineProps = { steps: readonly RoutineStep[]; index: number }

/** One piece for each step: filled once done, ink where the user is. The number is written above it. */
export const StepLine = ({ steps, index }: StepLineProps) => (
  <div aria-hidden className={cx('flex pt-2', steps.length > 20 ? 'gap-0.5' : 'gap-1')}>
    {steps.map(({ id, state }, place) => (
      <span key={id} className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-bg">
        <span
          className={cx(
            'fill absolute inset-0 bg-area transition-opacity duration-(--time-tick) ease-out',
            state !== 'done' && 'opacity-0',
          )}
        />
        <span
          className={cx(
            'fill absolute inset-0 bg-ink transition-opacity duration-(--time-tick) ease-out',
            place !== index && 'opacity-0',
          )}
        />
      </span>
    ))}
  </div>
)
