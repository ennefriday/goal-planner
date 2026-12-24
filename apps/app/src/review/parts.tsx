import type { DueItem, WeekReview } from '@goalwren/data'
import { type Day, dateWords, dayWords, numberWords, weekWords } from '@goalwren/domain'
import { AreaIcon } from '@goalwren/ui/components'
import { Check, CircleCheck, Flag, type LucideIcon, Milestone } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ShowAll } from '../goals/section'
import { countOf, joinWords } from '../goals/words'
import { areaOf } from '../habits/area'
import { useKeepPrivate } from '../lock/use-journal-lock'
import { WeekMosaic } from './week-mosaic'

type PartProps = { review: WeekReview }

/** Takes the focus when its part comes, so that a screen reader begins there. */
const Title = ({ children }: { children: ReactNode }) => (
  <h2
    tabIndex={-1}
    className="text-balance break-words font-extrabold text-display leading-[1.1] outline-none"
  >
    {children}
  </h2>
)

/** The week as a mosaic of everything that was done in it. */
export function Done({ review: { week, done } }: PartProps) {
  const count = (kind: (typeof done)[number]['kind']) =>
    done.filter((item) => item.kind === kind).length
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="font-semibold text-muted">{weekWords(week)}</p>
        <Title>{numberWords(done.length)} done</Title>
      </div>
      <WeekMosaic week={week} done={done} />
      <p className="font-semibold">
        {joinWords([
          countOf(count('habit'), 'habit tick'),
          countOf(count('task'), 'task'),
          countOf(count('routine'), 'routine'),
        ])}
      </p>
    </div>
  )
}

/** A week with little in it: short, and without a word about what was not done. */
export function Quiet({ review: { week, quiet, today } }: PartProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold text-muted">{weekWords(week)}</p>
      <Title>A quiet week</Title>
      {quiet && quiet.length > 0 && (
        <ul aria-label="Done" className="flex flex-col gap-2 py-1">
          {quiet.map((name) => (
            <li key={name} className="flex items-start gap-3 font-bold text-title">
              <Check aria-hidden className="size-6 shrink-0" strokeWidth={2.8} />
              <span className="min-w-0 break-words">{name}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted">
        {today > week.end ? 'A new one is just beginning.' : 'A new one begins tomorrow.'}
      </p>
    </div>
  )
}

/** Goals and milestones that were completed, solid in their colour. */
export function Reached({ review: { reached } }: PartProps) {
  return (
    <div className="flex flex-col gap-6">
      <Title>You got there</Title>
      <ul aria-label="Completed" className="flex flex-col gap-2.5">
        {reached.map(({ id, type, title, area }) => (
          <li
            key={id}
            data-area={areaOf(area).area}
            className="relative isolate flex min-h-28 flex-col justify-between gap-4 overflow-hidden rounded-lg bg-area-tint p-pad-md text-on-area"
          >
            <span aria-hidden className="fill -z-1 absolute inset-0 animate-reward-fill bg-area" />
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-words font-bold text-title">{title}</span>
              <Check
                aria-hidden
                className="size-8 shrink-0 animate-reward-tick"
                strokeWidth={2.8}
              />
            </span>
            <span className="font-semibold">
              {type === 'goal' ? 'Goal completed' : 'Milestone completed'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The habit that went best. The whole screen has its colour, as a finished tile does. */
export function Best({
  best: { habit, area, days, all },
}: {
  best: NonNullable<WeekReview['best']>
}) {
  const look = areaOf(area)
  return (
    <div className="flex flex-col gap-6">
      <span className="[&_svg]:size-14">
        <AreaIcon area={look.area} icon={look.areaIcon} />
      </span>
      <div className="flex flex-col gap-2">
        <p className="font-semibold">What went best</p>
        <Title>{habit.name}</Title>
      </div>
      <ul aria-label="Days it was done" className="flex flex-wrap gap-1.5">
        {days.map((day) => (
          <li key={day} className="flex w-10 flex-col items-center gap-1">
            <span className="grid aspect-square w-full place-items-center rounded-sm border-2 border-current">
              <Check aria-hidden className="size-5" strokeWidth={3} />
            </span>
            <span aria-hidden className="font-semibold text-label">
              {dayWords(day, { weekday: 'narrow' })}
            </span>
            <span className="sr-only">{dayWords(day, { weekday: 'long' })}</span>
          </li>
        ))}
      </ul>
      <p className="font-semibold">
        {all ? 'Every time you planned it.' : `On ${days.length} days.`}
      </p>
    </div>
  )
}

/** The wins of the evening check-ins, in the user's own words. */
export function Wins({ review: { wins } }: PartProps) {
  useKeepPrivate()
  return (
    <div data-private className="flex flex-col gap-6">
      <Title>{wins.length === 1 ? 'Your win' : 'Your wins'}</Title>
      <ul aria-label="Wins" className="flex flex-col gap-5">
        {wins.map(({ day, win }) => (
          <li key={day}>
            <p className="font-semibold text-label text-muted">
              {dayWords(day, { weekday: 'long' })}
            </p>
            <p className="whitespace-pre-line break-words font-bold text-title">{win}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

const FEW = 6
const ICONS: Record<DueItem['type'], { Icon: LucideIcon; name: string }> = {
  goal: { Icon: Flag, name: 'Goal' },
  milestone: { Icon: Milestone, name: 'Milestone' },
  task: { Icon: CircleCheck, name: 'Task' },
}

/** What has a date in the week that comes. */
export function Next({ review: { next, today, week } }: PartProps) {
  const [all, setAll] = useState(false)
  const shown = all ? next : next.slice(0, FEW)
  return (
    <div className="flex flex-col gap-5">
      <Title>{today > week.end ? 'Due this week' : 'Due next week'}</Title>
      <ul aria-label="Due">
        {shown.map((item) => (
          <li key={item.id} className="border-line not-first:border-t">
            <Due item={item} today={today} />
          </li>
        ))}
      </ul>
      {shown.length < next.length && (
        <div className="-mt-3">
          <ShowAll count={next.length} onClick={() => setAll(true)} />
        </div>
      )}
    </div>
  )
}

function Due({ item: { type, title, day, area }, today }: { item: DueItem; today: Day }) {
  const { Icon, name } = ICONS[type]
  return (
    <div className="flex min-h-14 items-center gap-3 py-2.5">
      <span
        data-area={areaOf(area).area}
        className="grid size-9 shrink-0 place-items-center rounded-sm bg-area-tint"
      >
        <Icon role="img" aria-label={name} className="size-5" strokeWidth={2} />
      </span>
      {/* With large text the day goes under the name. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="line-clamp-3 min-w-0 flex-1 basis-32 break-words font-semibold leading-tight">
          {title}
        </span>
        <span className="text-label text-muted">{dateWords(day, today)}</span>
      </span>
    </div>
  )
}
