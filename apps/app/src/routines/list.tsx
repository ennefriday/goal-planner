import type { RoutineDetails } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import {
  Button,
  EmptyState,
  ErrorState,
  FloatingButton,
  Glide,
  IconButton,
  Loading,
  Skeleton,
} from '@goalwren/ui/components'
import { ArrowDownUp, Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { Screen } from '../shell/screen'
import { RoutineCard } from './routine-card'
import { RoutineMenu } from './routine-menu'
import { RoutineOrder } from './routine-order'
import { useRoutineSheet } from './use-routine-sheet'

/** Every routine, to run, change and put in order. */
export function RoutineList() {
  const [tries, setTries] = useState(0)
  const { value: routines, error } = useLive((data) => data.routines.list(), [tries])
  const { value: profile } = useLive((data) => data.profile.get(), [])
  const [ordering, setOrdering] = useState(false)
  const [menu, setMenu] = useState<{ item: RoutineDetails; open: boolean }>()
  const { add, edit, sheet } = useRoutineSheet()

  const any = !error && Boolean(routines?.length)
  const canOrder = !error && routines !== undefined && routines.length > 1
  const arrange = canOrder && ordering

  return (
    <>
      <Screen
        title="Routines"
        waiting={!error && !routines}
        action={
          any && (
            <div className="-mr-2.5 flex items-center gap-2 desk:mr-0">
              {canOrder && (
                <IconButton
                  icon={arrange ? Check : ArrowDownUp}
                  label={arrange ? 'Done with the order' : 'Change the order'}
                  aria-pressed={arrange}
                  onClick={() => setOrdering(!ordering)}
                />
              )}
              <span className="hidden desk:block">
                <Button icon={Plus} onClick={() => add()}>
                  Add routine
                </Button>
              </span>
            </div>
          )
        }
      >
        {error ? (
          <ErrorState title="Your routines couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. They are still on this device.
          </ErrorState>
        ) : !routines ? (
          <Loading>
            <div className="tile-grid">
              {['a', 'b', 'c', 'd'].map((key) => (
                <Skeleton key={key} shape="tile" />
              ))}
            </div>
          </Loading>
        ) : routines.length === 0 ? (
          <EmptyState
            action={
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => add('Morning')}>Morning</Button>
                <Button onClick={() => add('Evening')}>Evening</Button>
                <Button variant="quiet" icon={Plus} onClick={() => add()}>
                  Start empty
                </Button>
              </div>
            }
          >
            Put small steps in a row, and do them one at a time. You can change every step.
          </EmptyState>
        ) : (
          <div className="pb-20 desk:pb-0">
            {arrange ? (
              <div className="max-w-xl">
                <RoutineOrder routines={routines} />
              </div>
            ) : (
              <Glide by={routines.map(({ routine }) => routine.id).join()}>
                <ul aria-label="Your routines" className="tile-grid">
                  {routines.map((item) => (
                    <li key={item.routine.id} data-glide={item.routine.id}>
                      <RoutineCard
                        item={item}
                        weekStart={profile?.weekStart ?? 'monday'}
                        onMenu={() => setMenu({ item, open: true })}
                      />
                    </li>
                  ))}
                </ul>
              </Glide>
            )}
          </div>
        )}
      </Screen>
      {any && !arrange && <FloatingButton icon={Plus} label="Add routine" onClick={() => add()} />}
      {menu && (
        <RoutineMenu
          {...menu}
          onClose={() => setMenu({ ...menu, open: false })}
          onEdit={() => edit(menu.item)}
        />
      )}
      {sheet}
    </>
  )
}
