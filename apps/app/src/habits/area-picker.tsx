import { useLive } from '@goalwren/data/react'
import { AREA_NAMES, AREAS } from '@goalwren/ui/areas'
import { Chips, type Option, TextField } from '@goalwren/ui/components'
import { Plus } from 'lucide-react'
import { areaOf } from './area'
import type { HabitForm } from './form'

const NONE = 'none'
const NEW = 'new'
const COLOURS = AREAS.map((area) => ({ value: area, label: AREA_NAMES[area], area }))

type AreaPickerProps = {
  form: Pick<HabitForm, 'categoryId' | 'newArea'>
  set: (change: Partial<HabitForm>) => void
  error?: string
}

/** The user's life areas to choose from, or a new one. It is made when the habit is saved. */
export function AreaPicker({ form: { categoryId, newArea }, set, error }: AreaPickerProps) {
  const { value: areas = [] } = useLive((data) => data.categories.list(), [])
  // A habit without an area is under Others. When that area is on the list, it stands for both.
  const others = areas.find((area) => area.isDefault && area.color === 'others')?.id ?? NONE
  const options: Option<string>[] = [
    ...areas.map((area) => ({ value: area.id, label: area.name, area: areaOf(area).area })),
    ...(others === NONE
      ? [{ value: NONE, label: AREA_NAMES.others, area: 'others' as const }]
      : []),
    { value: NEW, label: 'New area', icon: Plus },
  ]
  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="Life area"
        hideLabel
        options={options}
        value={newArea ? NEW : (categoryId ?? others)}
        onChange={(id) =>
          set(
            id === NEW
              ? { newArea: { name: '', color: 'health' } }
              : { newArea: null, categoryId: id === NONE ? null : id },
          )
        }
      />
      {newArea && (
        <>
          <TextField
            label="Area name"
            value={newArea.name}
            error={error}
            onChange={(event) => set({ newArea: { ...newArea, name: event.target.value } })}
          />
          <Chips
            label="Colour and icon"
            iconsOnly
            options={COLOURS}
            value={newArea.color}
            onChange={(color) => set({ newArea: { ...newArea, color } })}
          />
        </>
      )}
    </div>
  )
}
