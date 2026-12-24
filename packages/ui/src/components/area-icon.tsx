import {
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  Camera,
  Code,
  Coffee,
  Dumbbell,
  Flame,
  GraduationCap,
  Hammer,
  Heart,
  HeartPulse,
  House,
  Languages,
  Leaf,
  type LucideIcon,
  Moon,
  Music,
  Palette,
  PawPrint,
  PenLine,
  Plane,
  Shapes,
  Sprout,
  Star,
  Store,
  Sun,
  Trophy,
  User,
  Users,
  Utensils,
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

/** What an area of one's own can wear, by the name the storage layer keeps. */
export const AREA_ICON_CHOICES: Record<string, LucideIcon> = {
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  briefcase: Briefcase,
  store: Store,
  wallet: Wallet,
  users: Users,
  flame: Flame,
  brain: Brain,
  user: User,
  shapes: Shapes,
  heart: Heart,
  'book-open': BookOpen,
  'pen-line': PenLine,
  languages: Languages,
  code: Code,
  music: Music,
  palette: Palette,
  camera: Camera,
  dumbbell: Dumbbell,
  bike: Bike,
  plane: Plane,
  house: House,
  hammer: Hammer,
  utensils: Utensils,
  coffee: Coffee,
  'paw-print': PawPrint,
  sprout: Sprout,
  leaf: Leaf,
  sun: Sun,
  moon: Moon,
  star: Star,
  trophy: Trophy,
}

type AreaIconProps = {
  area: Area
  /** The area's own icon. Without one, or with one this version doesn't know, the colour's. */
  icon?: string
  /** Read aloud. Leave it out when the area's name is written beside the icon. */
  label?: string
  size?: 'sm' | 'md'
}

export function AreaIcon({ area, icon, label, size = 'md' }: AreaIconProps) {
  const Icon = AREA_ICON_CHOICES[icon ?? ''] ?? AREA_ICONS[area]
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
export function AreaBadge({
  area,
  icon,
  size = 'md',
}: Pick<AreaIconProps, 'area' | 'icon' | 'size'>) {
  return (
    <span
      aria-hidden
      data-area={area}
      className={cx(
        'grid shrink-0 place-items-center rounded-sm bg-area text-on-area',
        size === 'sm' ? 'size-7' : 'size-10',
      )}
    >
      <AreaIcon area={area} icon={icon} size={size === 'sm' ? 'sm' : 'md'} />
    </span>
  )
}
