import { Bell, CircleUser, Database, Info, Lock, Palette, Shapes, Sunrise } from 'lucide-react'
import type { ComponentType } from 'react'
import { AccountSection } from '../account/section'
import { LockSection } from '../lock/section'
import { NotificationsPage } from '../reminders/section'
import { About } from './about'
import { Areas } from './areas'
import { Data } from './data'
import { DayPage } from './day'
import { Look } from './look'

/* One list for the menu and the pages. The pages are imported here, so that they all open offline once Settings
   has: a page of its own would be fetched only when first opened. */
export const PAGES = [
  { to: '/settings/account', label: 'Account', Icon: CircleUser, Page: AccountSection },
  { to: '/settings/look', label: 'Look', Icon: Palette, Page: Look },
  { to: '/settings/day', label: 'Your day', Icon: Sunrise, Page: DayPage },
  { to: '/settings/reminders', label: 'Notifications', Icon: Bell, Page: NotificationsPage },
  { to: '/settings/lock', label: 'Journal lock', Icon: Lock, Page: LockSection },
  { to: '/settings/areas', label: 'Areas', Icon: Shapes, Page: Areas },
  { to: '/settings/data', label: 'Your data', Icon: Database, Page: Data },
  { to: '/settings/about', label: 'About', Icon: Info, Page: About },
] as const satisfies readonly { to: string; label: string; Icon: object; Page: ComponentType }[]

export type PageTo = (typeof PAGES)[number]['to']
