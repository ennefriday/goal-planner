import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'
import { cx } from './cx'

const PANEL = 'flex flex-col items-start gap-4 rounded-lg bg-surface p-pad-lg'

/** One line that says what goes here, and at most one button. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={PANEL}>
      <p className="max-w-[65ch] text-muted">{children}</p>
      {action}
    </div>
  )
}

type ErrorStateProps = {
  /** What went wrong, in plain words. */
  title: string
  /** What the user can do about it. */
  children?: ReactNode
  onRetry: () => void
  retryLabel?: string
  retrying?: boolean
}

export function ErrorState({
  title,
  children,
  onRetry,
  retryLabel = 'Try again',
  retrying,
}: ErrorStateProps) {
  return (
    <div className={PANEL}>
      <div role="alert" className="flex gap-3">
        <CircleAlert aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
        <div className="min-w-0">
          <p className="font-bold text-ink">{title}</p>
          {children && <div className="max-w-[65ch] text-muted">{children}</div>}
        </div>
      </div>
      <Button loading={retrying} onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  )
}

const SHAPE = {
  tile: 'min-h-39.5 rounded-lg',
  row: 'min-h-14 rounded-md',
  line: 'h-5 rounded-sm',
  title: 'h-8 w-1/2 rounded-sm',
}

/** A pale block the size of what is coming. */
export function Skeleton({ shape = 'line' }: { shape?: keyof typeof SHAPE }) {
  return <div aria-hidden className={cx('animate-wait bg-surface', SHAPE[shape])} />
}

/** Wraps skeletons and says once that something is loading. */
export function Loading({ label = 'Loading…', children }: { label?: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
