import { ClockAlert, Pause } from 'lucide-react'
import { Children, memo, type ReactNode } from 'react'
import { AREA_NAMES, type Area } from '../areas'
import { AreaIcon } from './area-icon'
import { cx } from './cx'
import { TickMark } from './tick'

export type ItemState = 'todo' | 'done' | 'overdue' | 'paused'

export type ItemProps = {
  /** One of the ten area colours. */
  area: Area
  /** The user's own name for the area. Leave it out for the ten defaults. */
  areaName?: string
  name: string
  /** One short line, such as "12 day streak" or the goal's name. */
  detail?: string
  /** Already written for the reader, such as "6:00 am". */
  time?: string
  state: ItemState
  /** Marks it done, or not done if it already is. A paused item can't be ticked. */
  onToggle: () => void
}

/** The button, its colours, and the solid layer that fades in when it is done. */
function ItemButton({
  area,
  state,
  onToggle,
  className,
  children,
}: Pick<ItemProps, 'area' | 'state' | 'onToggle'> & { className: string; children: ReactNode }) {
  const paused = state === 'paused'
  const done = state === 'done'
  return (
    <button
      type="button"
      data-area={area}
      aria-pressed={done}
      aria-disabled={paused || undefined}
      onClick={paused ? undefined : onToggle}
      className={cx(
        'pressable isolate w-full overflow-hidden text-left aria-disabled:cursor-default',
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
    </button>
  )
}

/** The small line: "Overdue" or "Paused" first, then the caller's own words. */
function Detail({ state, children }: { state: ItemState; children?: string }) {
  const [Icon, word] =
    state === 'overdue' ? [ClockAlert, 'Overdue'] : state === 'paused' ? [null, 'Paused'] : []
  if (!word && !children) return null
  return (
    <span className="line-clamp-2 break-words font-semibold text-label">
      {Icon && (
        <Icon aria-hidden className="mr-1 inline size-4 align-[-0.15em]" strokeWidth={2.4} />
      )}
      {word}
      {word && children && ' · '}
      {children}
    </span>
  )
}

const Mark = ({ state }: { state: ItemState }) =>
  state === 'paused' ? (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center">
      <Pause className="size-5" strokeWidth={2.4} />
    </span>
  ) : (
    <TickMark done={state === 'done'} />
  )

/** One habit or task. The whole tile is the button: pale until done, then solid. */
export const Tile = memo(function Tile({
  area,
  areaName = AREA_NAMES[area],
  name,
  detail,
  time,
  state,
  onToggle,
}: ItemProps) {
  return (
    <ItemButton
      area={area}
      state={state}
      onToggle={onToggle}
      className="flex h-full min-h-39.5 flex-col justify-between gap-3 rounded-lg p-pad-md"
    >
      {/* The name comes first for screen readers and sits last on screen. */}
      <span className="order-last flex w-full flex-col gap-1">
        <span className="line-clamp-3 break-words font-bold text-title">{name}</span>
        <Detail state={state}>{detail}</Detail>
      </span>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <AreaIcon area={area} label={areaName} size="sm" />
          {time && <span className="min-w-0 break-words font-semibold text-label">{time}</span>}
        </span>
        <Mark state={state} />
      </span>
    </ItemButton>
  )
})

/** The tile as a line in a list, for long days and large text. */
export const Row = memo(function Row({
  area,
  areaName = AREA_NAMES[area],
  name,
  detail,
  time,
  state,
  onToggle,
}: ItemProps) {
  const line = [time, detail].filter(Boolean).join(' · ')
  return (
    <ItemButton
      area={area}
      state={state}
      onToggle={onToggle}
      className="grid min-h-14 grid-cols-[auto_1fr_auto] items-center gap-x-3 px-pad-md py-pad-sm -outline-offset-3"
    >
      {/* When text is large the words take a line of their own under the icon and the tick. */}
      <span className="@max-[13rem]:order-4 order-2 @max-[13rem]:col-span-full min-w-0">
        <span className="line-clamp-2 break-words font-bold text-body leading-tight">{name}</span>
        <Detail state={state}>{line}</Detail>
      </span>
      <span className="order-1">
        <AreaIcon area={area} label={areaName} />
      </span>
      <span className="@max-[13rem]:col-start-3 order-3">
        <Mark state={state} />
      </span>
    </ItemButton>
  )
})

const items = (children: ReactNode, className?: string) =>
  Children.map(children, (child) => <li className={className}>{child}</li>)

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
    <ul aria-label={label} className="overflow-hidden rounded-lg">
      {items(children, '@container border-bg not-first:border-t')}
    </ul>
  )
}
