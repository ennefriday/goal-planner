import { ChevronRight, ClockAlert, type LucideIcon, Pause, Plus, Star } from 'lucide-react'
import { Children, isValidElement, memo, type ReactNode } from 'react'
import { AREA_NAMES, type Area } from '../areas'
import { AreaIcon } from './area-icon'
import { cx } from './cx'
import { useHold } from './hold'
import { Roll } from './roll'
import { Streak } from './streak'
import { TickMark } from './tick'

export type ItemState = 'todo' | 'done' | 'overdue' | 'paused'

export type ItemProps = {
  /** One of the ten area colours. */
  area: Area
  /** The user's own name for the area. Leave it out for the ten defaults. */
  areaName?: string
  /** The area's own icon, when it isn't its colour's. */
  areaIcon?: string
  name: string
  /** One short line, such as "12 day streak" or the goal's name. */
  detail?: string
  /** After the detail, with a flame. */
  streak?: { count: number; words: string }
  /** Already written for the reader, such as "6:00 am". */
  time?: string
  state: ItemState
  /** Marks it done, or not done if it already is. A paused item can't be ticked. */
  onToggle: () => void
  /** Each tap adds one, as in "3 of 8 glasses". The button then isn't something that is on or off. */
  adds?: boolean
  /** A tap opens it, such as a routine. It then isn't something that is on or off either. */
  opens?: boolean
  /** What press and hold does. Mouse, keyboard and screen reader get a small button for it. */
  more?: { label: string; icon: LucideIcon; onSelect: () => void }
}

/** The button, its colours, and the solid layer that fades in when it is done. */
function ItemButton({
  area,
  state,
  onToggle,
  adds,
  opens,
  more,
  className,
  moreClassName,
  children,
}: Pick<ItemProps, 'area' | 'state' | 'onToggle' | 'adds' | 'opens' | 'more'> & {
  className: string
  moreClassName: string
  children: ReactNode
}) {
  const paused = state === 'paused'
  const done = state === 'done'
  const hold = useHold(more?.onSelect)
  const button = (
    <button
      {...hold}
      type="button"
      data-area={area}
      aria-pressed={adds || opens ? undefined : done}
      aria-disabled={paused || undefined}
      onClick={paused ? undefined : onToggle}
      className={cx(
        'pressable isolate w-full select-none overflow-hidden text-left [-webkit-touch-callout:none] aria-disabled:cursor-default',
        paused ? 'bg-surface text-muted' : 'bg-area-tint',
        done ? 'text-on-area' : !paused && 'text-ink',
        className,
      )}
    >
      <span
        aria-hidden
        className={cx(
          'fill absolute inset-0 -z-1 bg-area transition-opacity duration-(--time-tick) ease-out',
          !done && 'opacity-0',
        )}
      />
      {children}
      {(adds || opens) && done && <span className="sr-only">Done</span>}
    </button>
  )
  if (!more) return button
  return (
    <div className="item relative h-full">
      {button}
      <button
        type="button"
        data-area={area}
        aria-label={more.label}
        title={more.label}
        onClick={more.onSelect}
        className={cx(
          'item-more pressable z-1 grid size-11 place-items-center rounded-md',
          done ? 'text-on-area' : 'text-ink',
          moreClassName,
        )}
      >
        <more.icon aria-hidden className="size-5" strokeWidth={2.2} />
      </button>
    </div>
  )
}

/** The small line: "Overdue" or "Paused" first, then the caller's own words. */
function Detail({
  state,
  streak,
  children,
}: Pick<ItemProps, 'state' | 'streak'> & { children?: string }) {
  const [Icon, word] =
    state === 'overdue' ? [ClockAlert, 'Overdue'] : state === 'paused' ? [null, 'Paused'] : []
  if (!word && !children && !streak) return null
  return (
    <span className="line-clamp-2 break-words font-semibold text-label">
      {Icon && (
        <Icon aria-hidden className="mr-1 inline size-4 align-[-0.15em]" strokeWidth={2.4} />
      )}
      {word}
      {word && children && ' · '}
      {children && <Roll>{children}</Roll>}
      {streak && (word || children) && ' · '}
      {streak && <Streak count={streak.count}>{streak.words}</Streak>}
    </span>
  )
}

const Mark = ({ state, adds, opens }: Pick<ItemProps, 'state' | 'adds' | 'opens'>) =>
  opens && state === 'todo' ? (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center">
      <ChevronRight className="size-6" strokeWidth={2.4} />
    </span>
  ) : state === 'paused' ? (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center">
      <Pause className="size-5" strokeWidth={2.4} />
    </span>
  ) : (
    <span className="relative grid shrink-0 place-items-center">
      <TickMark done={state === 'done'} />
      {adds && (
        <Plus
          aria-hidden
          className={cx(
            'absolute size-4 transition-opacity duration-(--time-tick) ease-out',
            state === 'done' && 'opacity-0',
          )}
          strokeWidth={3}
        />
      )}
    </span>
  )

/** One habit or task. The whole tile is the button: pale until done, then solid. */
export const Tile = memo(function Tile({
  area,
  areaName = AREA_NAMES[area],
  areaIcon,
  name,
  detail,
  streak,
  time,
  state,
  onToggle,
  adds,
  opens,
  more,
}: ItemProps) {
  return (
    <ItemButton
      area={area}
      state={state}
      onToggle={onToggle}
      adds={adds}
      opens={opens}
      more={more}
      moreClassName="top-2 right-11"
      className="flex h-full min-h-39.5 flex-col justify-between gap-3 rounded-lg p-pad-md"
    >
      {/* The name comes first for screen readers and sits last on screen. */}
      <span className="order-last flex w-full flex-col gap-1">
        <span className="line-clamp-3 break-words font-bold text-title">{name}</span>
        <Detail state={state} streak={streak}>
          {detail}
        </Detail>
      </span>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
          {time && <span className="min-w-0 break-words font-semibold text-label">{time}</span>}
        </span>
        <Mark state={state} adds={adds} opens={opens} />
      </span>
    </ItemButton>
  )
})

type RowProps = ItemProps & {
  /** One of the few that matter today. */
  starred?: boolean
}

/** The tile as a line in a list, for long days and large text. */
export const Row = memo(function Row({
  area,
  areaName = AREA_NAMES[area],
  areaIcon,
  name,
  detail,
  streak,
  time,
  state,
  onToggle,
  adds,
  opens,
  more,
  starred,
}: RowProps) {
  const line = [time, detail].filter(Boolean).join(' · ')
  return (
    <ItemButton
      area={area}
      state={state}
      onToggle={onToggle}
      adds={adds}
      opens={opens}
      more={more}
      moreClassName="inset-y-0 right-12 my-auto"
      className="grid min-h-14 grid-cols-[auto_1fr_auto] items-center gap-x-3 px-pad-md py-pad-sm -outline-offset-3"
    >
      {/* When text is large the words take a line of their own under the icon and the tick. */}
      <span
        className={cx(
          '@max-[13rem]:order-4 order-2 @max-[13rem]:col-span-full min-w-0',
          more && 'item-room',
        )}
      >
        <span className="line-clamp-2 break-words font-bold text-body leading-tight">
          {starred && (
            <Star
              aria-hidden
              className="mr-1.5 inline size-4 fill-current align-[-0.1em]"
              strokeWidth={2.4}
            />
          )}
          {name}
        </span>
        {starred && <span className="sr-only">Matters today</span>}
        <Detail state={state} streak={streak}>
          {line}
        </Detail>
      </span>
      <span className="order-1">
        <AreaIcon area={area} icon={areaIcon} label={areaName} />
      </span>
      <span className="@max-[13rem]:col-start-3 order-3">
        <Mark state={state} adds={adds} opens={opens} />
      </span>
    </ItemButton>
  )
})

/** Inside a `Glide`, items are known by their keys. */
const items = (children: ReactNode, className?: string) =>
  Children.map(children, (child) => (
    <li
      data-glide={isValidElement(child) ? (child.key ?? undefined) : undefined}
      className={className}
    >
      {child}
    </li>
  ))

/** Lays tiles out in two columns on a phone, up to four on a desktop, one when text is large. */
export function TileGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="tile-grid">
      {items(children)}
    </ul>
  )
}

/** Holds rows, with one thin line between them. */
export function RowList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label}>
      {items(
        children,
        // Each row cuts its own corners: a list that did would also cut off a row that glides into it.
        '@container overflow-hidden border-bg not-first:border-t first:rounded-t-lg last:rounded-b-lg',
      )}
    </ul>
  )
}
