import { cx, IconButton, iconButtonClass } from '@goalwren/ui/components'
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react'

type ToggleProps = { name: string; open: boolean; controls: string; onToggle: () => void }

/** Opens and closes a plan or milestone in place. */
export function Toggle({ name, open, controls, onToggle }: ToggleProps) {
  return (
    <button
      type="button"
      aria-label={`Steps in ${name}`}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={iconButtonClass}
    >
      <ChevronDown
        aria-hidden
        className={cx(
          'size-5 transition-transform duration-(--time-tick) ease-out',
          open && 'rotate-180',
        )}
        strokeWidth={2.2}
      />
    </button>
  )
}

export interface Order {
  isFirst: boolean
  isLast: boolean
  onMove: (by: 1 | -1) => void
}

/** Up and down, in place of the toggle while the order is being changed. */
export const OrderButtons = ({ name, order }: { name: string; order: Order }) => (
  <span className="flex shrink-0">
    <IconButton
      icon={ArrowUp}
      label={`Move ${name} up`}
      disabled={order.isFirst}
      onClick={() => order.onMove(-1)}
    />
    <IconButton
      icon={ArrowDown}
      label={`Move ${name} down`}
      disabled={order.isLast}
      onClick={() => order.onMove(1)}
    />
  </span>
)
