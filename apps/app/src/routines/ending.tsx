import type { RoutineDetails } from '@goalwren/data'
import { runWords } from '@goalwren/domain'
import type { Area } from '@goalwren/ui/areas'
import { Button, cx } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { RunFrame, useLeave } from './run-frame'
import { Middle, useSettling } from './run-parts'

type EndingProps = {
  details: RoutineDetails
  area: Area
  /** The last step was answered just now. */
  fresh: boolean
  children: ReactNode
}

/** The whole screen fills with the area's colour, as a finished tile does. */
export function Ending({ details: { routine, steps }, area, fresh, children }: EndingProps) {
  const leave = useLeave()
  const settling = useSettling('end', fresh ? '' : 'end')
  const heading = useRef<HTMLHeadingElement>(null)
  const any = steps.some(({ state }) => state === 'done')
  const all = steps.every(({ state }) => state === 'done')
  // The button that had the focus is gone.
  useEffect(() => {
    if (fresh) heading.current?.focus({ preventScroll: true })
  }, [fresh])
  return (
    <RunFrame
      title={routine.name}
      area={area}
      className={cx('bg-area-tint', any && '[--ink:var(--on-area)]')}
    >
      {any && (
        <span
          aria-hidden
          className={cx('fill -z-1 fixed inset-0 bg-area', fresh && 'animate-reward-fill')}
        />
      )}
      <Middle>
        <div className="flex flex-col gap-3">
          {any && (
            <Check
              aria-hidden
              className={cx('-ml-1 size-16', fresh && 'animate-reward-tick')}
              strokeWidth={2.8}
            />
          )}
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-balance break-words font-extrabold text-display leading-[1.1] outline-none"
          >
            {all ? 'All done' : any ? 'Finished' : 'Skipped this time'}
          </h2>
          <p className="font-semibold">{runWords(steps)}</p>
        </div>
      </Middle>
      <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
        <Button wide onClick={leave}>
          Done
        </Button>
        <div className="flex min-h-12">{children}</div>
      </div>
    </RunFrame>
  )
}
