import { ChevronDown } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { cx } from './cx'

type DisclosureProps = {
  label: string
  /** What is chosen now, readable while it is closed. */
  value: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}

/** One optional part of a form: a line that says what is chosen, and opens to change it. */
export function Disclosure({ label, value, open, onToggle, children }: DisclosureProps) {
  const id = useId()
  return (
    <div className="border-line border-t">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="pressable flex min-h-14 w-full flex-wrap items-center gap-x-4 py-pad-sm pr-8 text-left"
      >
        <span className="font-semibold">{label}</span>
        <span className="ml-auto min-w-0 break-words text-muted">{value}</span>
        <ChevronDown
          aria-hidden
          className={cx(
            'absolute right-0 size-5 text-muted transition-transform duration-(--time-tick) ease-out',
            open && 'rotate-180',
          )}
          strokeWidth={2}
        />
      </button>
      <div id={id} hidden={!open} className="pt-1 pb-5">
        {children}
      </div>
    </div>
  )
}
