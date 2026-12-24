import { useData, useLive } from '@goalwren/data/react'
import { BADGES, badgeWords, type Day } from '@goalwren/domain'
import { useEffect } from 'react'
import { LOOKS } from './look'

/** The badges earned on a day, for the end of the welcome. Shown here, they don't come again as a card. */
export function EarnedOn({ day }: { day: Day }) {
  const { badges } = useData()
  const { value } = useLive((data) => data.badges.list(), [])
  const today = new Set(value?.filter(({ earnedOn }) => earnedOn === day).map(({ key }) => key))
  const keys = BADGES.filter((key) => today.has(key))

  // biome-ignore lint/correctness/useExhaustiveDependencies: the keys are new each time, their words are not
  useEffect(() => {
    badges.markSeen(keys).catch((error) => console.error('Badges', error))
  }, [badges, keys.join()])

  if (keys.length === 0) return null
  return (
    <ul aria-label="Badges earned" className="flex flex-wrap gap-2">
      {keys.map((key, place) => {
        const { icon: Icon, area } = LOOKS[key]
        const delay = { animationDelay: `${200 + place * 80}ms` }
        return (
          // The page may be full of any colour, this one's too. The gap around a tile sets it apart.
          <li
            key={key}
            data-area={area}
            className="relative isolate flex min-h-11 items-center gap-2 overflow-hidden rounded-md border-2 border-bg bg-area-tint px-3 py-1.5 font-bold text-label text-on-area"
          >
            <span
              aria-hidden
              className="fill -z-1 absolute inset-0 animate-reward-fill bg-area"
              style={delay}
            />
            <Icon
              aria-hidden
              className="size-5 shrink-0 animate-reward-tick"
              strokeWidth={2.4}
              style={delay}
            />
            {badgeWords(key).name}
          </li>
        )
      })}
    </ul>
  )
}
