import { cx } from '@goalwren/ui/components'
import { Pencil } from 'lucide-react'
import type { ReactNode, Ref } from 'react'

type OpenerProps = {
  icon: ReactNode
  /** Answered: one line that keeps out of the way. */
  quiet: boolean
  onOpen: () => void
  ref?: Ref<HTMLButtonElement>
  children: ReactNode
}

/** The part of the check-in that opens it, before and after it is answered. */
export const Opener = ({ icon, quiet, onOpen, ref, children }: OpenerProps) => (
  <button
    ref={ref}
    type="button"
    aria-haspopup={quiet ? undefined : 'dialog'}
    onClick={onOpen}
    className={cx(
      'pressable flex min-w-0 gap-3 text-left',
      quiet
        ? '-mx-2 -mb-2 min-h-11 max-w-full items-center rounded-sm px-2 py-1.5'
        : 'flex-1 flex-wrap items-start gap-y-1 rounded-lg p-pad-md pr-0',
    )}
  >
    {icon}
    {/* With very large text the words of the card go under the icon. */}
    <span className={cx('min-w-0', !quiet && 'flex-1 basis-32')}>{children}</span>
    {quiet && (
      <>
        <span className="sr-only">Change</span>
        <Pencil aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={2} />
      </>
    )}
  </button>
)
