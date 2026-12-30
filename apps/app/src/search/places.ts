import { Bell, type LucideIcon } from 'lucide-react'
import { PAGES } from '../settings/pages'
import { PLACES } from '../shell/nav'

export type AppPlace = {
  to: (typeof PLACES)[number]['to'] | (typeof PAGES)[number]['to'] | '/news'
  label: string
  Icon: LucideIcon
  /** The page it is in, said beside its name. */
  inside?: string
  /** Other words it is found by. */
  also?: string
}

const ALSO: Partial<Record<AppPlace['to'], string>> = {
  '/journal': 'diary',
  '/progress': 'badges',
  '/news': 'bell',
  '/settings/look': 'theme dark light',
  '/settings/data': 'trash deleted export',
  '/settings/about': 'version licences crash reports privacy keyboard shortcuts welcome',
}

/** Every screen that can be gone to by name. */
export const APP_PLACES: AppPlace[] = [
  ...PLACES.map(({ to, label, Icon }) => ({ to, label, Icon })),
  { to: '/news' as const, label: 'News', Icon: Bell },
  ...PAGES.map(({ to, label, Icon }) => ({ to, label, Icon, inside: 'Settings' })),
].map((place) => ({ ...place, also: ALSO[place.to] }))
