import { TickMark } from '@goalwren/ui/components'
import { Ban } from 'lucide-react'

/** Never quite empty or full: only finishing it fills the ring. */
const level = (progress: number) => Math.min(86, Math.max(14, progress))

type StepMarkProps = { state: 'open' | 'done' | 'cancelled'; progress?: number }

/** A stop on the path: a ring that fills up as its tasks get done. Needs a `data-area` around it. */
export function StepMark({ state, progress = 0 }: StepMarkProps) {
  if (state === 'cancelled') {
    return (
      <span aria-hidden className="grid size-7 shrink-0 place-items-center text-muted">
        <Ban className="size-5" strokeWidth={2.2} />
      </span>
    )
  }
  return (
    <span className="relative shrink-0 rounded-full bg-bg [--tick-fill:var(--area)] [--tick-on:var(--on-area)]">
      <span aria-hidden className="absolute inset-0.5 overflow-hidden rounded-full">
        {state === 'open' && progress > 0 && (
          <span
            className="fill absolute inset-0 bg-area transition-transform duration-(--time-sheet) ease-out"
            style={{ transform: `translateY(${100 - level(progress)}%)` }}
          />
        )}
      </span>
      <TickMark done={state === 'done'} filled />
    </span>
  )
}
