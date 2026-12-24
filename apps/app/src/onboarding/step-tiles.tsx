import { type AreaColour, WELCOME_STEPS, type WelcomeStep } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'

/** Five small tiles that fill one by one, in the colours that were chosen. */
export function StepTiles({ step, areas }: { step: WelcomeStep; areas: readonly AreaColour[] }) {
  const at = WELCOME_STEPS.indexOf(step)
  return (
    <div
      role="progressbar"
      aria-label="Welcome"
      aria-valuemin={1}
      aria-valuemax={WELCOME_STEPS.length}
      aria-valuenow={at + 1}
      aria-valuetext={`Step ${at + 1} of ${WELCOME_STEPS.length}`}
      className="flex gap-[6px]"
    >
      {WELCOME_STEPS.map((each, place) => {
        const area = areas[place % areas.length]
        return (
          <span
            key={each}
            data-area={area}
            className={cx(
              'step-tile grid size-[24px] rounded-sm',
              area ? 'bg-area-tint' : 'bg-surface',
              place === at && 'inset-ring-2 inset-ring-ink',
            )}
          >
            <span
              data-on={place < at || undefined}
              className={cx('fill rounded-sm', area ? 'bg-area' : 'bg-primary')}
            />
          </span>
        )
      })}
    </div>
  )
}
