import type { Badge } from '@goalwren/data'
import { BADGES, type BadgeKey, badgeWords, dayWords } from '@goalwren/domain'
import { cx, Sheet } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { Fragment, useState } from 'react'
import { LOOKS } from './look'

/** Every badge there is. Each is pale until it is earned, and tells more when it is tapped. */
export function Mosaic({ earned }: { earned: readonly Badge[] }) {
  const [opened, setOpened] = useState<{ badge: BadgeKey; open: boolean }>()
  const known = new Map(earned.map((badge) => [badge.key, badge]))
  return (
    <>
      <ul aria-label="Badges" className="badge-grid">
        {BADGES.map((badge) => (
          <li key={badge}>
            <BadgeTile
              badge={badge}
              earned={known.has(badge)}
              onOpen={() => setOpened({ badge, open: true })}
            />
          </li>
        ))}
      </ul>
      {opened && (
        <BadgeSheet
          badge={opened.badge}
          earned={known.get(opened.badge)}
          open={opened.open}
          onClose={() => setOpened({ ...opened, open: false })}
        />
      )}
    </>
  )
}

type BadgeTileProps = { badge: BadgeKey; earned: boolean; onOpen: () => void }

function BadgeTile({ badge, earned, onOpen }: BadgeTileProps) {
  const { icon: Icon, area } = LOOKS[badge]
  const { name } = badgeWords(badge)
  return (
    <button
      type="button"
      aria-label={`${name}, ${earned ? 'earned' : 'not earned yet'}`}
      data-area={area}
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cx(
        'pressable isolate flex h-full min-h-28 w-full flex-col justify-between gap-3 overflow-hidden rounded-lg bg-area-tint p-3 text-left desk:min-h-36 desk:p-pad-md',
        earned ? 'text-on-area' : 'text-muted',
      )}
    >
      <Fill shown={earned} />
      <span aria-hidden className="flex w-full items-start justify-between">
        <Icon className="size-8 desk:size-10" strokeWidth={earned ? 2.2 : 1.8} />
        {earned && <Check className="size-5" strokeWidth={3} />}
      </span>
      <span className="w-full break-words font-bold text-label desk:text-body leading-tight">
        {/* A narrow tile must not break "check-ins" at its hyphen. */}
        {name.split(' ').map((word, index) => (
          <Fragment key={word}>
            {index > 0 && ' '}
            <span className="whitespace-nowrap">{word}</span>
          </Fragment>
        ))}
      </span>
    </button>
  )
}

const Fill = ({ shown }: { shown: boolean }) => (
  <span
    aria-hidden
    className={cx(
      'fill -z-1 absolute inset-0 bg-area transition-opacity duration-(--time-reward) ease-out',
      !shown && 'opacity-0',
    )}
  />
)

type BadgeSheetProps = {
  badge: BadgeKey
  earned: Badge | undefined
  open: boolean
  onClose: () => void
}

/** What a badge was for and when it was earned, or how to earn it. */
export function BadgeSheet({ badge, earned, open, onClose }: BadgeSheetProps) {
  const { icon: Icon, area } = LOOKS[badge]
  const { name, how, what } = badgeWords(badge, earned?.item)
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      <div
        data-area={area}
        className={cx(
          'flex min-h-39.5 flex-col justify-between gap-8 rounded-lg p-pad-md',
          earned ? 'bg-area text-on-area' : 'bg-area-tint',
        )}
      >
        <span aria-hidden className="flex items-start justify-between">
          <Icon className="size-16 animate-reward-tick" strokeWidth={earned ? 2 : 1.6} />
          {earned && <Check className="size-7" strokeWidth={2.8} />}
        </span>
        <div>
          <p className="break-words font-bold text-title">{earned ? what : how}</p>
          {earned && (
            <p className="pt-1 font-semibold">
              {dayWords(earned.earnedOn, { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>
      </div>
    </Sheet>
  )
}
