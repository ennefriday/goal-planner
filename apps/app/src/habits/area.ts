import type { Row } from '@goalwren/data'
import { AREA_NAMES, AREAS, type Area } from '@goalwren/ui/areas'

/** The colour and name of a life area. Without one, an item is under Others. */
export function areaOf(category: Pick<Row<'categories'>, 'name' | 'color'> | null): {
  area: Area
  areaName: string
} {
  const area = AREAS.find((key) => key === category?.color) ?? 'others'
  return { area, areaName: category?.name ?? AREA_NAMES.others }
}

/** The icon each colour comes with, by the name the storage layer keeps. */
export const AREA_ICON_NAMES: Record<Area, string> = {
  health: 'heart-pulse',
  education: 'graduation-cap',
  career: 'briefcase',
  business: 'store',
  financial: 'wallet',
  relationships: 'users',
  spiritual: 'flame',
  mental: 'brain',
  personal: 'user',
  others: 'shapes',
}
