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
