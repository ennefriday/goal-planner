import type { RoutineDetails } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, recentDay } from '@goalwren/domain'
import { Button, buttonClass, ErrorState, Loading, Skeleton } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useEffect, useState } from 'react'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'
import { showProblem } from '../problem'
import { RunFrame } from './run-frame'
import { Middle } from './run-parts'
import { Steps } from './steps'
import { useRoutineSheet } from './use-routine-sheet'

type RunScreenProps = {
  id: string
  /** The day in the address. Anything but one of the two days before means today. */
  asked: Day | undefined
}

/** One routine, a step at a time. */
export function RunScreen({ id, asked }: RunScreenProps) {
  const today = useToday()
  return today ? <Run id={id} first={recentDay(asked, today)} today={today} /> : <Opening />
}

const Opening = () => (
  <RunFrame title="Routine" className="bg-bg">
    <Loading>
      <div className="flex flex-col gap-4 pt-10">
        <Skeleton />
        <Skeleton shape="title" />
      </div>
    </Loading>
  </RunFrame>
)

type RunProps = { id: string; first: Day; today: Day }

/**
 * A run belongs to the day it was opened on, so the last steps of an evening still count for that evening after
 * midnight. Coming back to the app on another day starts that day's run.
 */
function Run({ id, first, today }: RunProps) {
  const data = useData()
  const [day, setDay] = useState(first)
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    // With its day, as the last answer stays on the screen while another day is read.
    async (d) => ({ day, details: await d.routines.get(id, day) }),
    [id, day, tries],
  )
  const run = useKept(value)

  /** An earlier day that was asked for stays. */
  const [follows] = useState(first === today)
  useEffect(() => {
    if (!follows) return
    const look = () => {
      if (document.visibilityState === 'visible') void data.today().then(setDay)
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [data, follows])

  if (error) {
    return (
      <RunFrame title="Routine" className="bg-bg">
        <Middle>
          <ErrorState title="This routine couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. It is still on this device.
          </ErrorState>
        </Middle>
      </RunFrame>
    )
  }
  if (!run) return <Opening />
  const { details } = run
  if (!details) return <Missing id={id} />
  if (details.steps.length === 0) return <NoSteps details={details} />
  return (
    <Steps
      key={run.day}
      details={details}
      day={run.day}
      today={today}
      onToday={() => setDay(today)}
    />
  )
}

/** Every habit in it rests today, or nothing is left in it. */
function NoSteps({ details }: { details: RoutineDetails }) {
  const { edit, sheet } = useRoutineSheet()
  return (
    <RunFrame
      title={details.routine.name}
      area={areaOf(details.area).area}
      className="bg-area-tint"
    >
      <Middle>
        <h2 className="text-balance font-extrabold text-display leading-[1.1]">
          {details.allSteps.length > 0 ? 'Its habits rest today' : 'No steps yet'}
        </h2>
      </Middle>
      <Button wide icon={Pencil} onClick={() => edit(details)}>
        Edit routine
      </Button>
      {sheet}
    </RunFrame>
  )
}

/** An address without a routine: deleted, or never there. */
function Missing({ id }: { id: string }) {
  const data = useData()
  const { value: trashed } = useLive(
    async (d) => (await d.trash.list()).find((item) => item.table === 'routines' && item.id === id),
    [id],
  )
  return (
    <RunFrame title={trashed?.name ?? 'Routine not found'} className="bg-bg">
      <Middle>
        <p className="pb-6 text-muted">
          {trashed ? 'This routine is in the trash.' : 'It may have been deleted.'}
        </p>
        {trashed ? (
          <Button onClick={() => void data.trash.restore('routines', id).catch(showProblem)}>
            Restore routine
          </Button>
        ) : (
          <Link to="/routines" replace className={buttonClass()}>
            See your routines
          </Link>
        )}
      </Middle>
    </RunFrame>
  )
}
