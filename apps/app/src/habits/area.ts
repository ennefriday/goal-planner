import { type Data, InputError, type Row } from '@goalwren/data'
import { AREA_NAMES, AREAS, type Area } from '@goalwren/ui/areas'

/** The colour, name and icon of a life area. Without one, an item is under Others. */
export function areaOf(category: Pick<Row<'categories'>, 'name' | 'color' | 'icon'> | null): {
  area: Area
  areaName: string
  areaIcon: string
} {
  const area = AREAS.find((key) => key === category?.color) ?? 'others'
  return {
    area,
    areaName: category?.name ?? AREA_NAMES.others,
    areaIcon: category?.icon ?? AREA_ICON_NAMES.others,
  }
}

/** The icon each colour comes with, by the name the storage layer keeps. */
const AREA_ICON_NAMES: Record<Area, string> = {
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

/** What a form says about the life area. */
export interface AreaChoice {
  categoryId: string | null
  /** A life area to make when the form is saved. */
  newArea: { name: string; color: Area } | null
}

/** How the life area a form says will look. */
export function chosenArea({ categoryId, newArea }: AreaChoice, areas: Row<'categories'>[]) {
  if (!newArea) return areaOf(areas.find((area) => area.id === categoryId) ?? null)
  const { name, color } = newArea
  return areaOf({ name: name || 'New area', color, icon: AREA_ICON_NAMES[color] })
}

/** Makes the new life area, if there is one, and chooses it. A wrong name is reported as `newArea`. */
export async function saveArea(data: Data, { categoryId, newArea }: AreaChoice) {
  if (!newArea) return { categoryId, newArea }
  const { name, color } = newArea
  try {
    const icon = AREA_ICON_NAMES[color]
    return { categoryId: await data.categories.create({ name, color, icon }), newArea: null }
  } catch (error) {
    if (!(error instanceof InputError)) throw error
    throw new InputError(error.message, { newArea: error.message })
  }
}
