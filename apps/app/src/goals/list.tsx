import { arrangeGoals, type GoalSummary } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import {
  Button,
  EmptyState,
  ErrorState,
  Glide,
  IconButton,
  Loading,
  Roll,
  Skeleton,
} from '@goalwren/ui/components'
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Check,
  LayoutGrid,
  Plus,
  Rows3,
  SlidersHorizontal,
} from 'lucide-react'
import { useState } from 'react'
import { showProblem } from '../problem'
import { SearchButton } from '../search/search-button'
import { Screen } from '../shell/screen'
import { AddButton, FloatingAdd, useAddGoal } from './add-goal'
import { FilterSheet } from './filter-sheet'
import { GoalCard, GoalLine } from './goal-item'
import { GoalsSwitch } from './goals-switch'
import { NO_FILTER, useGoalView } from './view'

/** Every goal. `beside` is true while one of them is open next to the list. */
export function GoalList({ beside }: { beside: boolean }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value: goals, error } = useLive(
    async (data) =>
      (await Promise.all([data.goals.list(), data.goals.list({ archived: true })])).flat(),
    [tries],
  )
  const [ordering, setOrdering] = useState(false)
  const { add, sheet } = useAddGoal()
  const any = goals !== undefined && goals.length > 0
  return (
    <>
      <Screen
        title="Goals"
        beside={beside}
        waiting={!error && !goals}
        action={
          any &&
          !beside && (
            <div className="-mr-2.5 flex items-center gap-2 desk:mr-0">
              <SearchButton />
              <AddButton onClick={add} />
            </div>
          )
        }
      >
        <GoalsSwitch at="goals" />
        {error ? (
          <ErrorState title="Your goals couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. They are still on this device.
          </ErrorState>
        ) : !goals || !today ? (
          <Loading>
            <div className="tile-grid">
              {['a', 'b', 'c', 'd'].map((key) => (
                <Skeleton key={key} shape="tile" />
              ))}
            </div>
          </Loading>
        ) : any ? (
          <Goals
            goals={goals}
            today={today}
            beside={beside}
            ordering={ordering}
            setOrdering={setOrdering}
          />
        ) : (
          <EmptyState
            action={
              <Button icon={Plus} onClick={add}>
                Add a goal
              </Button>
            }
          >
            What do you want to achieve?
          </EmptyState>
        )}
      </Screen>
      {!beside && any && !ordering && <FloatingAdd onClick={add} />}
      {sheet}
    </>
  )
}

type GoalsProps = {
  goals: GoalSummary[]
  today: Day
  beside: boolean
  ordering: boolean
  setOrdering: (ordering: boolean) => void
}

function Goals({ goals, today, beside, ordering, setOrdering }: GoalsProps) {
  const { status, areaId, sort, layout, set } = useGoalView()
  const [filtering, setFiltering] = useState(false)

  const shown = arrangeGoals(goals, { status, areaId, sort })
  const filtered = status !== 'all' || areaId !== null
  const canOrder = sort === 'own' && shown.length > 1
  const arrange = canOrder && ordering
  const other = layout === 'cards' ? 'list' : 'cards'
  const asList = beside || arrange || layout === 'list'
  const count = goals.filter(({ goal }) => !goal.archivedAt).length

  return (
    <div className="pb-20 desk:pb-0">
      {(goals.length > 1 || filtered) && (
        <div className="flex min-h-11 flex-wrap items-center gap-x-3 pb-3">
          <p className="min-w-0 flex-1 basis-24 text-muted" role="status">
            <Roll>
              {filtered ? `${shown.length} shown` : `${count} ${count === 1 ? 'goal' : 'goals'}`}
            </Roll>
          </p>
          {filtered && (
            <button
              type="button"
              onClick={() => set(NO_FILTER)}
              className="pressable min-h-11 rounded-sm px-2 font-semibold underline underline-offset-4"
            >
              Clear filters
            </button>
          )}
          <div className="-mr-2.5 ml-auto flex">
            {canOrder && (
              <IconButton
                icon={arrange ? Check : ArrowDownUp}
                label={arrange ? 'Done with the order' : 'Change the order'}
                aria-pressed={arrange}
                onClick={() => setOrdering(!ordering)}
              />
            )}
            {!arrange && (
              <IconButton
                icon={SlidersHorizontal}
                label="Filter and sort"
                onClick={() => setFiltering(true)}
              />
            )}
            {!beside && !arrange && (
              <IconButton
                icon={other === 'list' ? Rows3 : LayoutGrid}
                label={`Show as ${other}`}
                onClick={() => set({ layout: other })}
              />
            )}
          </div>
        </div>
      )}
      <Glide by={shown.map(({ goal }) => goal.id).join()}>
        {shown.length === 0 ? (
          <Nothing filtered={filtered} />
        ) : asList ? (
          <Lines goals={shown} today={today} ordering={arrange} />
        ) : (
          <ul aria-label="Your goals" className="tile-grid">
            {shown.map((item) => (
              <li key={item.goal.id} data-glide={item.goal.id}>
                <GoalCard item={item} today={today} />
              </li>
            ))}
          </ul>
        )}
      </Glide>
      <FilterSheet
        open={filtering}
        onClose={() => setFiltering(false)}
        goals={goals}
        found={shown.length}
      />
    </div>
  )
}

/** Without a filter, this means every goal is archived. */
function Nothing({ filtered }: { filtered: boolean }) {
  const set = useGoalView((view) => view.set)
  return (
    <EmptyState
      action={
        filtered ? (
          <Button onClick={() => set(NO_FILTER)}>Clear filters</Button>
        ) : (
          <Button onClick={() => set({ status: 'archived' })}>Show archived goals</Button>
        )
      }
    >
      {filtered ? 'No goals match these filters.' : 'All your goals are archived.'}
    </EmptyState>
  )
}

type LinesProps = { goals: GoalSummary[]; today: Day; ordering: boolean }

function Lines({ goals, today, ordering }: LinesProps) {
  const data = useData()
  const ids = goals.map(({ goal }) => goal.id)
  const move = (index: number, by: 1 | -1) => {
    const [id = ''] = ids.slice(index, index + 1)
    const next = ids.toSpliced(index, 1).toSpliced(index + by, 0, id)
    data.goals.setOrder(next).catch(showProblem)
  }
  return (
    <ul aria-label="Your goals">
      {goals.map((item, index) => (
        <li
          key={item.goal.id}
          data-glide={item.goal.id}
          className="flex flex-wrap items-center border-line not-first:border-t"
        >
          <div className="@container min-w-0 flex-1 basis-40">
            <GoalLine item={item} today={today} brief={ordering} />
          </div>
          {ordering && (
            <div className="-mr-2.5 ml-auto flex">
              <IconButton
                icon={ArrowUp}
                label={`Move ${item.goal.title} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              />
              <IconButton
                icon={ArrowDown}
                label={`Move ${item.goal.title} down`}
                disabled={index === goals.length - 1}
                onClick={() => move(index, 1)}
              />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
