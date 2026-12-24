import type { Row } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { AREA_NAMES, AREAS } from '@goalwren/ui/areas'
import { AreaBadge, Button, ErrorState, Loading, Skeleton } from '@goalwren/ui/components'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { areaOf } from '../habits/area'
import { GripButton, Movers } from '../tasks/move-buttons'
import { SortableList } from '../tasks/sortable-list'
import { AreaSheet } from './area-sheet'
import { SubHeading } from './sub-heading'

type Area = Row<'categories'>

const idOf = (area: Area) => area.id
const nameOf = (area: Area) => area.name

/** The user's own life areas, then the ten that are always there. */
export function Areas() {
  const data = useData()
  const { value: areas, error } = useLive((data) => data.categories.list(), [])
  const [moving, setMoving] = useState<string | null>(null)
  const [sheet, setSheet] = useState<{ area: Area | null; open: boolean; key: number }>()
  const open = (area: Area | null) =>
    setSheet((last) => ({ area, open: true, key: (last?.key ?? 0) + 1 }))

  if (error) {
    return (
      <ErrorState title="Your areas couldn’t open" onRetry={() => location.reload()}>
        Nothing is lost.
      </ErrorState>
    )
  }
  if (!areas) {
    return (
      <Loading label="Opening your areas">
        <Skeleton shape="row" />
      </Loading>
    )
  }
  const own = areas.filter((area) => !area.isDefault)
  return (
    <div data-glide-scope className="relative flex flex-col gap-3">
      <SubHeading>Yours</SubHeading>
      {own.length === 0 ? (
        <p className="text-muted">None yet. Add one, such as Music.</p>
      ) : (
        <SortableList
          label="Your areas"
          items={own}
          idOf={idOf}
          nameOf={nameOf}
          liftBy="grip"
          onMove={(_, ids) => data.categories.reorder(ids)}
        >
          {({ item, index, count, move, grip }) => {
            const { area, areaIcon } = areaOf(item)
            const named = { id: item.id, title: item.name }
            return (
              <div className="flex min-h-15 items-center gap-3 py-1">
                <button
                  type="button"
                  aria-label={`Edit ${item.name}`}
                  onClick={() => open(item)}
                  className="pressable group flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-md text-left"
                >
                  <span className="shrink-0 transition-transform duration-(--time-pop) ease-pop group-hover:-rotate-6 group-active:-rotate-12">
                    <AreaBadge area={area} icon={areaIcon} />
                  </span>
                  <span className="min-w-0 break-words font-bold">{item.name}</span>
                </button>
                <div className="flex shrink-0">
                  {moving === item.id ? (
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
                      onOpen={() => setMoving(item.id)}
                    />
                  )}
                </div>
              </div>
            )
          }}
        </SortableList>
      )}
      <Button data-glide="new" variant="quiet" wide icon={Plus} onClick={() => open(null)}>
        New area
      </Button>

      <div data-glide="always title" className="pt-4">
        <SubHeading>Always there</SubHeading>
      </div>
      <ul
        data-glide="always"
        aria-label="Always there"
        className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3"
      >
        {AREAS.map((key) => (
          <li key={key} className="flex min-w-0 items-center gap-2.5">
            <AreaBadge area={key} size="sm" />
            <span className="min-w-0 break-words font-semibold text-label">{AREA_NAMES[key]}</span>
          </li>
        ))}
      </ul>
      {sheet && (
        <AreaSheet
          key={sheet.key}
          area={sheet.area}
          open={sheet.open}
          onClose={() => setSheet((last) => last && { ...last, open: false })}
        />
      )}
    </div>
  )
}
