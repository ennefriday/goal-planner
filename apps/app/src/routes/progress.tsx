import { useLive } from '@goalwren/data/react'
import { BADGES } from '@goalwren/domain'
import { ErrorState, Loading, Roll, Skeleton } from '@goalwren/ui/components'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Mosaic } from '../badges/mosaic'
import { Screen } from '../shell/screen'

export const Route = createFileRoute('/progress')({ component: Progress })

function Progress() {
  const [tries, setTries] = useState(0)
  const { value: earned, error } = useLive((data) => data.badges.list(), [tries])
  return (
    <Screen
      title="Progress"
      waiting={!error && !earned}
      line={
        earned && (
          <p className="text-muted">
            {earned.length === 0 ? (
              'Tap a badge to see how to earn it.'
            ) : (
              <>
                <span className="font-semibold text-ink">
                  <Roll>{`${earned.length} of ${BADGES.length}`}</Roll>
                </span>{' '}
                badges
              </>
            )}
          </p>
        )
      }
    >
      {error ? (
        <ErrorState title="Your badges couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. They are still on this device.
        </ErrorState>
      ) : earned ? (
        <Mosaic earned={earned} />
      ) : (
        <Loading>
          <div className="badge-grid">
            {BADGES.map((badge) => (
              <Skeleton key={badge} shape="tile" />
            ))}
          </div>
        </Loading>
      )}
    </Screen>
  )
}
