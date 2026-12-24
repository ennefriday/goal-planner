import type { HabitSummary, StepParent } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import type { Area } from '@goalwren/ui/areas'
import {
  AreaIcon,
  Button,
  buttonClass,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  Skeleton,
} from '@goalwren/ui/components'
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, ChevronRight, Map as PlanIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { areaOf } from '../habits/area'
import { HabitLine } from '../habits/list'
import { showProblem } from '../problem'
import { Screen } from '../shell/screen'
import type { StatusChange } from './status'
import { NAMES } from './words'

type Parent = StepParent | null

const FOLDERS = { goals: '', plans: 'plans/', milestones: 'milestones/' }
export const pathOf = (parent: Parent): string =>
  parent ? `/goals/${FOLDERS[parent.type]}${parent.id}` : '/goals'

/** The line above the title: Back, and what can be done at the other end. */
export function Bar({ up, children }: { up: Parent; children?: ReactNode }) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return (
    <div className="-mx-2.5 flex items-center justify-between pb-2">
      <IconButton
        icon={ArrowLeft}
        label="Back"
        onClick={() => (canGoBack ? router.history.back() : void navigate({ to: pathOf(up) }))}
      />
      <div className="flex">{children}</div>
    </div>
  )
}

type UpLinkProps = {
  parent: NonNullable<Parent>
  name: string
  /** A goal's life area. Its icon tells a goal from a plan. */
  area?: Parameters<typeof areaOf>[0]
}

/** The way to the goal or plan that something belongs to. */
export function UpLink({ parent, name, area }: UpLinkProps) {
  const look = area === undefined ? null : areaOf(area)
  return (
    <Link
      to={pathOf(parent)}
      className="pressable -mx-2 flex min-h-11 w-fit min-w-0 items-center gap-2 rounded-md px-2 font-semibold"
    >
      {look ? (
        <AreaIcon area={look.area} icon={look.areaIcon} size="sm" />
      ) : (
        <PlanIcon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
      )}
      <span className="min-w-0 break-words">
        <span className="sr-only">{parent.type === 'goals' ? 'Goal: ' : 'Plan: '}</span>
        {name}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={2.4} />
    </Link>
  )
}

type NoticeProps = {
  /** Left out when the line under the title says it all. */
  text?: string
  change: Pick<StatusChange<string>, 'label' | 'icon'>
  onChange: () => void
}

/** How the item stands, and the one step that makes sense from here. */
export function Notice({ text, change: { label, icon }, onChange }: NoticeProps) {
  if (!text) {
    return (
      <div>
        <Button variant="quiet" icon={icon} onClick={onChange}>
          {label}
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-pad-md">
      <p className="font-semibold">{text}</p>
      <Button icon={icon} onClick={onChange}>
        {label}
      </Button>
    </div>
  )
}

type PageBodyProps = { area: Area; aside: ReactNode; children: ReactNode }

/** The steps, with the habits beside them where there is room. */
export const PageBody = ({ area, aside, children }: PageBodyProps) => (
  <div
    data-area={area}
    data-glide-scope
    className="relative flex flex-col gap-x-16 gap-y-8 pb-10 desk:flex-row desk:items-start"
  >
    <div className="flex min-w-0 max-w-2xl flex-1 flex-col gap-5">{children}</div>
    <div className="desk:w-80 empty:hidden">{aside}</div>
  </div>
)

export function Habits({ habits, today }: { habits: HabitSummary[]; today: Day }) {
  const { value: profile } = useLive((data) => data.profile.get(), [])
  if (habits.length === 0) return null
  return (
    <section data-glide="habits" className="flex flex-col gap-1">
      <h2 className="font-bold text-title">Habits</h2>
      <ul>
        {habits.map((item) => (
          <li key={item.habit.id} className="@container border-line not-first:border-t">
            <HabitLine item={item} today={today} weekStart={profile?.weekStart ?? 'monday'} />
          </li>
        ))}
      </ul>
    </section>
  )
}

type Which = { type: 'plans' | 'milestones'; id: string }

export const Waiting = ({ type }: Pick<Which, 'type'>) => (
  <Screen title={type === 'plans' ? 'Plan' : 'Milestone'} bar={<Bar up={null} />} waiting>
    <Loading>
      <div className="flex max-w-xl flex-col gap-4">
        <Skeleton shape="row" />
        <Skeleton shape="row" />
        <Skeleton shape="row" />
      </div>
    </Loading>
  </Screen>
)

export const Broken = ({ type, onRetry }: Pick<Which, 'type'> & { onRetry: () => void }) => (
  <Screen title={type === 'plans' ? 'Plan' : 'Milestone'} bar={<Bar up={null} />}>
    <ErrorState title={`This ${NAMES[type]} couldn’t open`} onRetry={onRetry}>
      Nothing is lost. It is still on this device.
    </ErrorState>
  </Screen>
)

/** An address without an item: deleted, or never there. */
export function Missing({ type, id }: Which) {
  const data = useData()
  const { value: trashed } = useLive((d) => d.steps.trashed({ type, id }), [type, id])
  const name = NAMES[type]
  if (trashed === undefined) return <Waiting type={type} />
  if (!trashed) {
    return (
      <Screen
        title={type === 'plans' ? 'Plan not found' : 'Milestone not found'}
        bar={<Bar up={null} />}
      >
        <EmptyState
          action={
            <Link to="/goals" className={buttonClass()}>
              See your goals
            </Link>
          }
        >
          It may have been deleted.
        </EmptyState>
      </Screen>
    )
  }
  const { restore } = trashed
  const alone = restore.id === id
  return (
    <Screen title={trashed.name} bar={<Bar up={null} />}>
      <EmptyState
        action={
          <Button
            onClick={() => void data.trash.restore(restore.type, restore.id).catch(showProblem)}
          >
            Restore {NAMES[restore.type]}
          </Button>
        }
      >
        {alone
          ? `This ${name} is in the trash.`
          : `This ${name} is in the trash, together with the ${NAMES[restore.type]} “${restore.name}”.`}
      </EmptyState>
    </Screen>
  )
}
