import { useData, useLive } from '@goalwren/data/react'
import { badgeWords, type Day } from '@goalwren/domain'
import { useEffect } from 'react'
import { BadgeMark } from './badge-mark'

/** The badges earned on a day, for the end of the welcome. Shown here, they don't come again as a card. */
export function EarnedOn({ day }: { day: Day }) {
  const { badges } = useData()
  const { value } = useLive((data) => data.badges.list(), [])
  const earned = value?.filter(({ earnedOn }) => earnedOn === day) ?? []
  const keys = earned.map(({ key }) => key)

  // biome-ignore lint/correctness/useExhaustiveDependencies: the keys are new each time, their words are not
  useEffect(() => {
    badges.markSeen(keys).catch((error) => console.error('Badges', error))
  }, [badges, keys.join()])

  if (keys.length === 0) return null
  return (
    <ul aria-label="Badges earned" className="flex flex-wrap gap-2">
      {keys.map((key, place) => (
        <li
          key={key}
          className="flex items-center gap-2.5 rounded-md bg-bg py-1.5 pr-3.5 pl-1.5 font-bold text-ink text-label"
        >
          <BadgeMark badge={key} size="sm" place={place} />
          {badgeWords(key).name}
        </li>
      ))}
    </ul>
  )
}
