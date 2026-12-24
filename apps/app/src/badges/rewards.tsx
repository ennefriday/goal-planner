import type { Badge } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { type BadgeKey, rewardWords } from '@goalwren/domain'
import { rewardFeedback } from '@goalwren/platform/haptics'
import { Button, cx, sinkAway } from '@goalwren/ui/components'
import { useRouterState } from '@tanstack/react-router'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { BadgeMark } from './badge-mark'
import { whenQuiet } from './quiet'

/** The welcome shows its badges itself, and a routine is not interrupted. The card waits until they are left. */
const NOT_HERE = /^\/(welcome|routines\/.)/

/** Until the card has landed, a tap still reaches what is under it. */
const LANDED = 500

/** Celebrates what was earned on this device, once: one card, whenever the user pauses. */
export function Rewards() {
  const { badges } = useData()
  const away = useRouterState({ select: ({ location }) => NOT_HERE.test(location.pathname) })
  const { value } = useLive((data) => data.badges.unseen(), [])
  const [card, setCard] = useState<Badge[]>()
  // If it can't be saved that they were seen, they still don't come back before the next start.
  const shown = useRef(new Set<BadgeKey>())
  const next = value?.filter(({ key }) => !shown.current.has(key)) ?? []
  const due = !away && !card && next.length > 0

  const show = useEffectEvent(() => {
    setCard(next)
    rewardFeedback()
  })
  useEffect(() => (due ? whenQuiet(() => show()) : undefined), [due])

  const seen = (keys: BadgeKey[]) => {
    for (const key of keys) shown.current.add(key)
    badges.markSeen(keys).catch((error) => console.error('Badges', error))
  }

  return (
    // Always on the page, so that a screen reader hears what is put into it.
    <div role="status" className="contents">
      {card && !away && <Card earned={card} onSeen={seen} onClose={() => setCard(undefined)} />}
    </div>
  )
}

type CardProps = {
  earned: Badge[]
  onSeen: (keys: BadgeKey[]) => void
  onClose: () => void
}

function Card({ earned, onSeen, onClose }: CardProps) {
  const [landed, setLanded] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const before = useRef<EventTarget>(null)
  const { title, line } = rewardWords(earned)
  const many = earned.length > 1

  const land = useEffectEvent(() => {
    setLanded(true)
    onSeen(earned.map(({ key }) => key))
  })
  useEffect(() => {
    const timer = setTimeout(() => land(), LANDED)
    return () => clearTimeout(timer)
  }, [])

  // Messages rise above the card while it is there (see styles.css).
  useEffect(() => {
    if (!box.current) return
    const { style } = document.body
    const measure = new ResizeObserver(([entry]) => {
      style.setProperty('--reward-room', `${entry?.borderBoxSize[0]?.blockSize ?? 0}px`)
    })
    measure.observe(box.current)
    return () => {
      measure.disconnect()
      style.removeProperty('--reward-room')
    }
  }, [])

  // One function that stays, or each drawing would count as leaving.
  const place = useCallback((node: HTMLDivElement | null) => {
    box.current = node
    return sinkAway(node)
  }, [])

  const close = () => {
    const inside = box.current?.contains(document.activeElement)
    onClose()
    if (inside && before.current instanceof HTMLElement) before.current.focus()
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: these only add Escape, and remember where the focus was
    <div
      ref={place}
      data-raised
      data-reward
      onFocus={({ relatedTarget }) => {
        if (!box.current?.contains(relatedTarget)) before.current = relatedTarget
      }}
      onKeyDown={({ key }) => {
        if (key === 'Escape') close()
      }}
      className={cx(
        'fixed inset-x-4 bottom-(--reward-bottom) z-10 mx-auto flex max-h-[calc(100dvh-var(--reward-bottom)-1.5rem)] max-w-lg animate-reward-in flex-col gap-4 overflow-y-auto rounded-lg bg-bg p-pad-md text-ink shadow-float desk:right-10 desk:left-auto desk:w-sm',
        !landed && 'pointer-events-none',
      )}
    >
      <div className={cx('flex', many ? 'flex-col gap-3' : 'flex-wrap items-center gap-4')}>
        <span className="flex flex-wrap gap-2">
          {earned.map(({ key }, index) => (
            <BadgeMark key={key} badge={key} size={many ? 'md' : 'lg'} place={index} />
          ))}
        </span>
        <div className={cx('min-w-0', !many && 'flex-1 basis-40')}>
          {!many && <p className="font-semibold text-label text-muted">New badge</p>}
          <p className="break-words font-extrabold text-title">{title}</p>
          <p className="break-words pt-1">{line}</p>
        </div>
      </div>
      <Button wide onClick={close}>
        Nice
      </Button>
    </div>
  )
}
