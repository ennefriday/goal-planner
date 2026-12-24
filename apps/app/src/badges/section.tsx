import { useLive } from '@goalwren/data/react'
import { BADGES } from '@goalwren/domain'
import { ErrorState, Roll, Skeleton } from '@goalwren/ui/components'
import { useState } from 'react'
import { Block } from '../progress/block'
import { Mosaic } from './mosaic'

/** Every badge, on Progress. */
export function BadgesBlock() {
  const [tries, setTries] = useState(0)
  const { value: earned, error } = useLive((data) => data.badges.list(), [tries])
  return (
    <Block
      title="Badges"
      line={
        earned &&
        (earned.length === 0 ? (
          'Tap a badge to see how to earn it.'
        ) : (
          <>
            <span className="font-semibold text-ink">
              <Roll>{`${earned.length} of ${BADGES.length}`}</Roll>
            </span>{' '}
            badges
          </>
        ))
      }
    >
      {error ? (
        <ErrorState title="Your badges couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. They are still on this device.
        </ErrorState>
      ) : earned ? (
        <Mosaic earned={earned} />
      ) : (
        <div className="badge-grid">
          {BADGES.map((badge) => (
            <Skeleton key={badge} shape="tile" />
          ))}
        </div>
      )}
    </Block>
  )
}
