import type { WeekReview } from '@goalwren/data'
import { Button, cx } from '@goalwren/ui/components'
import { useCanGoBack, useNavigate } from '@tanstack/react-router'
import { NotebookPen } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { useJournalLock } from '../lock/use-journal-lock'
import { RunFrame, useLeave } from '../routines/run-frame'
import { BackButton, Middle, QuietButton, useSettling, Way } from '../routines/run-parts'
import { Best, Done, Next, Quiet, Reached, Wins } from './parts'
import { seen } from './use-review'

type Step = 'done' | 'quiet' | 'reached' | 'best' | 'wins' | 'next'

/** Only what there is something to say about. */
function stepsOf({ quiet, reached, best, wins, next }: WeekReview, locked: boolean): Step[] {
  const steps: Step[] = [quiet ? 'quiet' : 'done']
  if (reached.length > 0) steps.push('reached')
  if (best) steps.push('best')
  if (wins.length > 0 && !locked) steps.push('wins')
  if (next.length > 0) steps.push('next')
  return steps
}

/** One part of the week on the screen at a time. The last one offers to write about it. */
export function Steps({ review }: { review: WeekReview }) {
  const { locked } = useJournalLock()
  const steps = stepsOf(review, locked)
  const [at, setAt] = useState(0)
  // The lock can take a part away while it is on the screen.
  const index = Math.min(at, steps.length - 1)
  const step = steps[index] ?? 'done'
  const isLast = index === steps.length - 1
  const settling = useSettling(step)
  const leave = useLeave('/progress')
  const write = useWrite(review)
  const box = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  // The button that had the focus says something else now. With large text the new part would begin out of sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs for each new step
  useEffect(() => {
    if (!moved.current) return
    const heading = box.current?.querySelector<HTMLElement>('h2')
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'nearest' })
  }, [step])

  const go = (to: number) => {
    moved.current = true
    setAt(to)
  }
  const finish = (then: () => void) => {
    seen(review.week)
    then()
  }

  const best = step === 'best' ? review.best : null
  return (
    <RunFrame
      title="Your week"
      home="/progress"
      area={best ? areaOf(best.area).area : undefined}
      className={best ? 'bg-area-tint [--ink:var(--on-area)]' : 'bg-bg'}
      aside={
        steps.length > 1 && (
          <p className="shrink-0 font-bold">
            {index + 1} of {steps.length}
          </p>
        )
      }
    >
      {best && <span aria-hidden className="fill -z-1 fixed inset-0 animate-reward-fill bg-area" />}
      <Middle>
        <div ref={box} key={step} className="animate-rise-in">
          {partOf(step, review)}
        </div>
      </Middle>
      <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
        <Button wide onClick={() => (isLast ? finish(leave) : go(index + 1))}>
          {isLast ? 'Done' : 'Next'}
        </Button>
        <div className="flex min-h-12 flex-wrap justify-between gap-2">
          {index > 0 ? <BackButton onClick={() => go(index - 1)} /> : <span />}
          {isLast && (
            <QuietButton onClick={() => finish(write)}>
              <NotebookPen aria-hidden className="size-5" strokeWidth={2.2} />
              Write about it
            </QuietButton>
          )}
        </div>
      </div>
      <Way count={index} onBack={() => go(index - 1)} />
    </RunFrame>
  )
}

function partOf(step: Step, review: WeekReview): ReactNode {
  switch (step) {
    case 'done':
      return <Done review={review} />
    case 'quiet':
      return <Quiet review={review} />
    case 'reached':
      return <Reached review={review} />
    case 'best':
      return review.best && <Best best={review.best} />
    case 'wins':
      return <Wins review={review} />
    case 'next':
      return <Next review={review} />
  }
}

/** Opens a new reflection in place of the look back, so that Back leads to where that was opened from. */
function useWrite({ week }: WeekReview) {
  const navigate = useNavigate()
  const leave = useLeave('/progress')
  const canGoBack = useCanGoBack()
  return () => {
    const open = (replace: boolean) =>
      void navigate({ to: '/journal/new', search: { week: week.start }, replace })
    if (!canGoBack) return open(true)
    // Each part has an entry in the history, and all of them have to go first.
    addEventListener('popstate', () => setTimeout(() => open(false)), { once: true })
    leave()
  }
}
