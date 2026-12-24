import {
  Brain,
  Briefcase,
  Flame,
  GraduationCap,
  HeartPulse,
  type LucideIcon,
  Shapes,
  Store,
  User,
  Users,
  Wallet,
} from 'lucide-react'
import type { Area } from '../areas'
import { cx } from './cx'

export const AREA_ICONS: Record<Area, LucideIcon> = {
  health: HeartPulse,
  education: GraduationCap,
  career: Briefcase,
  business: Store,
  financial: Wallet,
  relationships: Users,
  spiritual: Flame,
  mental: Brain,
  personal: User,
  others: Shapes,
}

type AreaIconProps = {
  area: Area
  /** Read aloud. Leave it out when the area's name is written beside the icon. */
  label?: string
  size?: 'sm' | 'md'
}

export function AreaIcon({ area, label, size = 'md' }: AreaIconProps) {
  const Icon = AREA_ICONS[area]
  return (
    <Icon
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={size === 'sm' ? 'size-5 shrink-0' : 'size-6 shrink-0'}
      strokeWidth={2}
    />
  )
}

/** The icon on its area's solid colour. The name must be written beside it. */
export function AreaBadge({ area, size = 'md' }: Pick<AreaIconProps, 'area' | 'size'>) {
  return (
    <span
      aria-hidden
      data-area={area}
      className={cx(
        'grid shrink-0 place-items-center rounded-sm bg-area text-on-area',
        size === 'sm' ? 'size-7' : 'size-10',
      )}
    >
      <AreaIcon area={area} size={size === 'sm' ? 'sm' : 'md'} />
    </span>
  )
}
