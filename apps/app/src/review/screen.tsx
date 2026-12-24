import type { WeekReview } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { type Day, weekToReview } from '@goalwren/domain'
import { ErrorState, Loading, Skeleton } from '@goalwren/ui/components'
import { Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useKept } from '../kept'
import { RunFrame } from '../routines/run-frame'
import { Middle } from '../routines/run-parts'
import { Steps } from './steps'

const TITLE = 'Your week'

/** The look back at the week, one thing at a time. */
export function ReviewScreen() {
  const today = useToday()
  return today ? <Open today={today} /> : <Opening />
}

const Opening = () => (
  <RunFrame title={TITLE} home="/progress" className="bg-bg">
    <Loading>
      <div className="flex flex-col gap-4 pt-10">
        <Skeleton />
        <Skeleton shape="title" />
      </div>
    </Loading>
  </RunFrame>
)

/** It stays with the week it was opened on, also when the days for it run out meanwhile. */
function Open({ today }: { today: Day }) {
  const [opened] = useState(today)
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    async (data): Promise<WeekReview | null> => {
      const { weekStart } = await data.profile.get()
      // The card waits for the evening, but its notification comes at the time the user chose.
      const week = weekToReview(opened, 'evening', weekStart)
      return week && data.review.get(week)
    },
    [opened, tries],
  )
  const review = useKept(value)
  if (error) {
    return (
      <RunFrame title={TITLE} home="/progress" className="bg-bg">
        <Middle>
          <ErrorState title="Your week couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. Everything is still on this device.
          </ErrorState>
        </Middle>
      </RunFrame>
    )
  }
  if (review === undefined) return <Opening />
  // An old address, or a week that is over by now.
  if (!review) return <Navigate to="/progress" replace />
  return <Steps review={review} />
}
