import type { BadgeKey } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { LOOKS } from './look'

type BadgeMarkProps = {
  badge: BadgeKey
  size?: 'sm' | 'md' | 'lg'
  /** Its place among the badges that fill one after another. */
  place?: number
}

const SIZES = {
  sm: ['size-9 rounded-sm', 'size-5'],
  md: ['size-14 rounded-md', 'size-7'],
  lg: ['size-20 rounded-lg', 'size-10'],
}

/** An earned badge as a small tile. It fills with its colour, and its icon lands on it. */
export function BadgeMark({ badge, size = 'md', place = 0 }: BadgeMarkProps) {
  const { icon: Icon, area } = LOOKS[badge]
  const [tile, icon] = SIZES[size]
  const delay = { animationDelay: `${200 + place * 80}ms` }
  return (
    <span
      aria-hidden
      data-area={area}
      className={cx(
        'relative isolate grid shrink-0 place-items-center overflow-hidden bg-area-tint text-on-area',
        tile,
      )}
    >
      <span className="fill -z-1 absolute inset-0 animate-reward-fill bg-area" style={delay} />
      <Icon className={cx('animate-reward-tick', icon)} strokeWidth={2.2} style={delay} />
    </span>
  )
}
