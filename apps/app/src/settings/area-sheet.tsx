import { AREA_NAME_MAX, InputError, type Row } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import type { Area } from '@goalwren/ui/areas'
import {
  AREA_ICON_CHOICES,
  AreaBadge,
  Button,
  ColourChoice,
  Cover,
  Sheet,
  TextField,
  toast,
} from '@goalwren/ui/components'
import { Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { problemOf, showProblem } from '../problem'

/** "heart-pulse" as "Heart pulse". */
const iconName = (key: string) => {
  const words = key.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

type AreaSheetProps = { area: Row<'categories'> | null; open: boolean; onClose: () => void }

/** Adds an area of the user's own, or changes one. */
export function AreaSheet({ area, open, onClose }: AreaSheetProps) {
  const data = useData()
  const start = area ? areaOf(area) : null
  const [name, setName] = useState(area?.name ?? '')
  const [color, setColor] = useState<Area>(start?.area ?? 'career')
  const [icon, setIcon] = useState(area?.icon || 'star')
  const [error, setError] = useState<string>()
  const busy = useRef(false)
  const field = useRef<HTMLInputElement>(null)
  const ids = useId()

  const save = async () => {
    if (busy.current) return
    busy.current = true
    try {
      const fields = { name, color, icon }
      if (area) await data.categories.update(area.id, fields)
      else await data.categories.create(fields)
      onClose()
    } catch (problem) {
      if (problem instanceof InputError && problem.fields.name) {
        setError(problem.fields.name)
        field.current?.focus()
      } else toast(problemOf(problem))
    }
    busy.current = false
  }

  const remove = async (id: string, called: string) => {
    onClose()
    try {
      await data.categories.trash(id)
      toast(`${called} deleted`, {
        onUndo: () => void data.categories.restore(id).catch(showProblem),
      })
    } catch (problem) {
      showProblem(problem)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={area ? 'Edit area' : 'New area'}
      initialFocus={area ? undefined : field}
      footer={
        <Button type="submit" form={`${ids}-form`} wide>
          {area ? 'Save' : 'Add area'}
        </Button>
      }
    >
      <form
        id={`${ids}-form`}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <div className="flex items-end gap-3">
          {/* A new key lets it arrive again with each choice. */}
          <span key={`${color}-${icon}`} className="shrink-0 animate-rise-in pb-1.5">
            <AreaBadge area={color} icon={icon} />
          </span>
          <div className="min-w-0 flex-1">
            <TextField
              ref={field}
              label="Name"
              value={name}
              maxLength={AREA_NAME_MAX}
              enterKeyHint="done"
              error={error}
              onChange={(event) => {
                setName(event.target.value)
                setError(undefined)
              }}
            />
          </div>
        </div>
        <ColourChoice value={color} onChange={setColor} />
        <fieldset className="min-w-0">
          <legend className="mb-2 font-semibold text-label">Icon</legend>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
            {Object.entries(AREA_ICON_CHOICES).map(([key, Icon]) => (
              <span
                key={key}
                data-area={color}
                className="pressable focus-ring-within group relative grid aspect-square min-h-11 place-items-center rounded-sm bg-surface has-checked:bg-area has-checked:text-on-area"
              >
                <Cover
                  group={`${ids}-icon`}
                  label={iconName(key)}
                  chosen={icon === key}
                  onChoose={() => setIcon(key)}
                />
                <Icon
                  aria-hidden
                  className="size-5 transition-transform duration-(--time-pop) ease-pop group-has-checked:scale-125"
                  strokeWidth={2}
                />
              </span>
            ))}
          </div>
        </fieldset>
        {area && (
          <button
            type="button"
            onClick={() => void remove(area.id, area.name)}
            className="pressable -mx-2 flex min-h-11 items-center gap-2 self-start rounded-sm px-2 font-bold underline decoration-2 underline-offset-4"
          >
            <Trash2 aria-hidden className="size-5" strokeWidth={2.2} />
            Delete area
          </button>
        )}
      </form>
    </Sheet>
  )
}
