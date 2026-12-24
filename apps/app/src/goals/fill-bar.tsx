import { cx } from '@goalwren/ui/components'

type FillBarProps = {
  /** 0 to 100. */
  value: number
  /** On a goal that rests, the bar has no colour of its own. */
  resting?: boolean
  /** The bar sits on the page instead of on a card. */
  onPage?: boolean
}

/** A goal's bar. The number is always written beside it. Needs a `data-area` around it. */
export const FillBar = ({ value, resting, onPage }: FillBarProps) => (
  <span
    aria-hidden
    className={cx(
      'block h-2 overflow-hidden rounded-full',
      !onPage ? 'bg-bg' : resting ? 'bg-surface' : 'bg-area-tint',
    )}
  >
    <span
      className={cx(
        'fill block h-full rounded-full transition-transform duration-(--time-reward) ease-out',
        resting ? 'bg-control' : 'bg-area',
      )}
      style={{ transform: `translateX(${value - 100}%)` }}
    />
  </span>
)
