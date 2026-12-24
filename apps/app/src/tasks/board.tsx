import type { TaskGroups } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import {
  Button,
  cx,
  EmptyState,
  ErrorState,
  FloatingButton,
  Glide,
  IconButton,
  Loading,
  Skeleton,
} from '@goalwren/ui/components'
import { ArrowDownUp, Check, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { GoalsSwitch } from '../goals/goals-switch'
import { remember, remembered } from '../remember'
import { SearchButton } from '../search/search-button'
import { Screen } from '../shell/screen'
import { Finished } from './finished'
import { Groups } from './groups'
import { lately, stayLonger, useLatelyRound } from './lately'
import { QuickAdd } from './quick-add'
import { reuse } from './same'
import { useTaskSheet } from './use-task-sheet'

const MOVED_KEY = 'goalwren.tasks.moved'

type TaskBoardProps = {
  /** A task to open at once. */
  asked?: string | undefined
  /** It is open now, so coming back must not open it again. */
  onAsked: () => void
}

/** Every task, by date. */
export function TaskBoard({ asked, onAsked }: TaskBoardProps) {
  const today = useToday()
  const round = useLatelyRound()
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.tasks.groups(lately), [round, tries])
  const [groups, setGroups] = useState<TaskGroups>()
  const [read, setRead] = useState(value)
  if (value && value !== read) {
    setRead(value)
    setGroups(reuse(groups, value))
  }
  const [ordering, setOrdering] = useState(false)
  const [typing, setTyping] = useState(false)
  // Has the user found out that a task can be dragged? Then the hint goes away for good.
  const [moved, setMoved] = useState(() => remembered(MOVED_KEY) !== null)
  const { add, open, sheet } = useTaskSheet()

  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each task that is asked for
  useEffect(() => {
    if (!asked) return
    onAsked()
    open(asked)
  }, [asked, open])

  const onMoved = useCallback(() => {
    remember(MOVED_KEY, 'yes')
    setMoved(true)
  }, [])

  const canOrder = groups?.some(({ items }) => items.length > 1) ?? false
  const arrange = canOrder && ordering
  const ids = groups?.map(({ group, items }) => [group, ...items.map(({ task }) => task.id)])
  const empty = groups?.every(({ items }) => items.length === 0)

  return (
    <>
      <Screen
        title="Tasks"
        waiting={!error && !groups}
        action={
          groups && (
            <div className="-mr-2.5 flex items-center gap-2 desk:mr-0">
              <SearchButton />
              {canOrder && (
                <IconButton
                  icon={arrange ? Check : ArrowDownUp}
                  label={arrange ? 'Done with the order' : 'Change the order'}
                  aria-pressed={arrange}
                  onClick={() => setOrdering(!ordering)}
                />
              )}
              <span className="hidden desk:block">
                <Button icon={Plus} onClick={add}>
                  Add task
                </Button>
              </span>
            </div>
          )
        }
      >
        <GoalsSwitch at="tasks" />
        {error ? (
          <ErrorState title="Your tasks couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. They are still on this device.
          </ErrorState>
        ) : !groups || !today ? (
          <Loading>
            <div className="flex max-w-3xl flex-col gap-2.5">
              <Skeleton shape="row" />
              <Skeleton shape="row" />
              <Skeleton shape="row" />
            </div>
          </Loading>
        ) : (
          <div
            className="max-w-3xl pb-20 desk:pb-0"
            onPointerMove={stayLonger}
            onPointerDown={stayLonger}
          >
            <QuickAdd today={today} onTyping={setTyping} onOpen={open} />
            <Glide by={String(ids)}>
              {empty ? (
                <EmptyState>Nothing to do right now. Type your next task above.</EmptyState>
              ) : (
                <Groups groups={groups} ordering={arrange} onOpen={open} onMoved={onMoved} />
              )}
              {canOrder && !moved && !arrange && (
                <p
                  data-glide="hint"
                  className="pt-4 text-label text-muted [@media(hover:hover)]:hidden"
                >
                  Hold a task to move it.
                </p>
              )}
              <div data-glide="done" className={cx(empty ? 'pt-6' : 'pt-8')}>
                <Finished onOpen={open} />
              </div>
            </Glide>
          </div>
        )}
      </Screen>
      {groups && !arrange && !typing && (
        <FloatingButton icon={Plus} label="Add task" onClick={add} />
      )}
      {sheet}
    </>
  )
}
