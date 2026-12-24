import { Button, cx, FieldError } from '@goalwren/ui/components'
import { type FormEvent, type ReactNode, useEffect, useRef } from 'react'
import { BackButton, QuietButton, useSettling } from '../routines/run-parts'

export const HEADING = 'welcome-question'

type StepProps = {
  question: string
  /** Beside the question. */
  aside?: ReactNode
  children?: ReactNode
  /** Null when there is nothing to go on with yet. Skipping is always possible. */
  onNext: (() => void) | null
  onBack?: () => void
  onSkip?: () => void
  /** Why saving didn't work, where no field says it. */
  problem?: string
  /** In place of Next and Skip. */
  footer?: ReactNode
}

/** One question in large type, what answers it, and the way on. */
export function Step({
  question,
  aside,
  children,
  onNext,
  onBack,
  onSkip,
  problem,
  footer,
}: StepProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  const settling = useSettling(question, '')
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // `settling` keeps a second tap away from the buttons. Enter in a field was meant for this step.
    onNext?.()
  }
  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={(event) => event.repeat && event.key === 'Enter' && event.preventDefault()}
      className="flex flex-1 flex-col desk:flex-none"
    >
      <title>{`${question} · Goalwren`}</title>
      <div className="welcome-step flex flex-1 flex-col gap-5 pt-7 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1
            id={HEADING}
            ref={heading}
            tabIndex={-1}
            className="min-w-0 text-balance break-words font-extrabold text-display leading-[1.1] outline-none"
          >
            {question}
          </h1>
          {aside}
        </div>
        {children}
      </div>
      <div className={cx('flex flex-col gap-3', settling && 'pointer-events-none')}>
        {problem && <FieldError>{problem}</FieldError>}
        {footer ?? (
          <Button wide type="submit" disabled={!onNext}>
            Next
          </Button>
        )}
        <div className="-mx-3 flex min-h-12 flex-wrap justify-between gap-2">
          {onBack ? <BackButton onClick={onBack} /> : <span />}
          {onSkip && <QuietButton onClick={onSkip}>Skip</QuietButton>}
        </div>
      </div>
    </form>
  )
}
