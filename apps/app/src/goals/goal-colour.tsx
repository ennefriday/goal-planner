import type { GoalSummary } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import type { Area } from '@goalwren/ui/areas'
import { ColourChoice, Sheet } from '@goalwren/ui/components'
import { areaOf } from '../habits/area'
import { AREAS_COLOUR } from './form'

type GoalColourProps = {
  /** The goal's own colour, or null while it has its area's. */
  colour: Area | null
  /** How its area looks. */
  look: ReturnType<typeof areaOf>
  onChange: (colour: Area | null) => void
  /** Choosing does its work at once, outside of a form. */
  atOnce?: boolean
}

/** The colour of its area, or one of the ten for this goal alone. */
export const GoalColour = ({ look, colour, onChange, ...rest }: GoalColourProps) => (
  <ColourChoice
    hideLabel
    value={colour}
    onChange={onChange}
    follows={{
      label: AREAS_COLOUR,
      area: look.area,
      icon: look.areaIcon,
      onChoose: () => onChange(null),
    }}
    {...rest}
  />
)

type ColourSheetProps = {
  goal: GoalSummary['goal']
  open: boolean
  onClose: () => void
  onChoose: (colour: Area | null) => void
}

/** One tap gives the goal another colour. */
export function ColourSheet({ goal, open, onClose, onChoose }: ColourSheetProps) {
  const { value: areas = [] } = useLive((data) => data.categories.all(), [])
  return (
    <Sheet open={open} onClose={onClose} title="Colour">
      <GoalColour
        atOnce
        colour={goal.color ?? null}
        look={areaOf(areas.find((area) => area.id === goal.categoryId) ?? null)}
        onChange={onChoose}
      />
    </Sheet>
  )
}
