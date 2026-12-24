import type { RoutineDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { AreaIcon } from '@goalwren/ui/components'
import { useState } from 'react'
import { areaOf } from '../habits/area'
import { GripButton, Movers } from '../tasks/move-buttons'
import { SortableList } from '../tasks/sortable-list'

const idOf = ({ routine }: RoutineDetails) => routine.id
const nameOf = ({ routine }: RoutineDetails) => routine.name

/** Only the names, to drag into the user's own order. */
export function RoutineOrder({ routines }: { routines: RoutineDetails[] }) {
  const data = useData()
  const [moving, setMoving] = useState<string | null>(null)
  return (
    <SortableList
      label="Your routines"
      items={routines}
      idOf={idOf}
      nameOf={nameOf}
      liftBy="grip"
      onMove={(_, ids) => data.routines.setOrder(ids)}
    >
      {({ item, index, count, move, grip }) => {
        const { area, areaName, areaIcon } = areaOf(item.area)
        const named = { id: idOf(item), title: nameOf(item) }
        return (
          <div className="flex min-h-16 flex-wrap items-center gap-x-3 py-2">
            <span
              data-area={area}
              className="grid size-10 shrink-0 place-items-center rounded-sm bg-area-tint"
            >
              <AreaIcon area={area} icon={areaIcon} label={areaName} />
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 basis-24 break-words font-bold leading-tight">
              {named.title}
            </span>
            <div className="-mr-2.5 ml-auto flex shrink-0">
              {moving === named.id ? (
                <Movers
                  item={named}
                  isFirst={index === 0}
                  isLast={index === count - 1}
                  move={move}
                  onLeave={() => setMoving(null)}
                />
              ) : (
                <GripButton
                  item={named}
                  grip={grip}
                  move={move}
                  onOpen={() => setMoving(named.id)}
                />
              )}
            </div>
          </div>
        )
      }}
    </SortableList>
  )
}
