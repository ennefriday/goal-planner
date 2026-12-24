import type { HabitDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { addDays, type Day, firstEffectiveDay } from '@goalwren/domain'
import { Button, SegmentedControl, Sheet, TextField, toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { Archive, CircleStop, Pause, Play, Trash2 } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { problemOf, showProblem } from '../problem'

/** Saves a change, then says so with a way back. */
async function change(work: () => Promise<void>, done: string, undo: () => Promise<void>) {
  try {
    await work()
    toast(done, { onUndo: () => void undo().catch(showProblem) })
  } catch (error) {
    showProblem(error)
  }
}

type HabitProps = { details: HabitDetails; today: Day }

/** The one button that sets a resting habit going again. */
export function WakeButton({ details }: { details: HabitDetails }) {
  const data = useData()
  const { habit, status } = details
  const { unarchive, reopen, resume } = data.habits
  const [label, wake] = habit.archivedAt
    ? ['Bring back', unarchive]
    : status === 'ended'
      ? ['Start again', reopen]
      : ['Resume', resume]
  return (
    <Button icon={Play} onClick={() => void wake(habit.id).catch(showProblem)}>
      {label}
    </Button>
  )
}

/** Pause, end, archive and delete: whichever make sense for the habit now. */
export function Actions({ details, today }: HabitProps) {
  const data = useData()
  const [pausing, setPausing] = useState({ open: false, key: 0 })
  const [deleting, setDeleting] = useState(false)
  const { habit, status, pause } = details
  const { habits } = data
  const { id } = habit

  const end = () =>
    change(
      () => habits.end(id),
      'Habit ended',
      async () => {
        await habits.reopen(id)
        if (status === 'paused') await habits.pause(id, pause?.endsOn ?? undefined)
      },
    )
  const archive = () =>
    change(
      () => habits.archive(id),
      'Habit archived',
      () => habits.unarchive(id),
    )

  return (
    <section aria-label="Manage this habit" className="flex flex-wrap gap-2">
      {!habit.archivedAt && (
        <>
          {status === 'active' && (
            <Button
              variant="quiet"
              icon={Pause}
              onClick={() => setPausing({ open: true, key: pausing.key + 1 })}
            >
              Pause
            </Button>
          )}
          {status !== 'ended' && (
            <Button variant="quiet" icon={CircleStop} onClick={end}>
              End
            </Button>
          )}
          <Button variant="quiet" icon={Archive} onClick={archive}>
            Archive
          </Button>
        </>
      )}
      <Button variant="quiet" icon={Trash2} onClick={() => setDeleting(true)}>
        Delete
      </Button>
      <PauseSheet
        key={pausing.key}
        open={pausing.open}
        onClose={() => setPausing({ ...pausing, open: false })}
        details={details}
        today={today}
      />
      <DeleteSheet
        open={deleting}
        onClose={() => setDeleting(false)}
        details={details}
        onArchive={archive}
      />
    </section>
  )
}

const LENGTHS = [
  { value: 'open', label: 'Until I resume' },
  { value: 'date', label: 'Until a date' },
] as const

type SheetProps = { open: boolean; onClose: () => void; details: HabitDetails }

function PauseSheet({ open, onClose, details, today }: SheetProps & { today: Day }) {
  const data = useData()
  const { habit, logs } = details
  const ticked = logs.some((log) => log.day === today && log.done)
  const firstDay = firstEffectiveDay(today, ticked)
  const [length, setLength] = useState<(typeof LENGTHS)[number]['value']>('open')
  const [back, setBack] = useState(addDays(firstDay, 7))
  const [error, setError] = useState('')
  const id = useId()

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (length === 'date' && !(back > firstDay)) {
      return setError(back ? 'Choose a later date.' : 'Choose a date.')
    }
    try {
      await data.habits.pause(habit.id, length === 'date' ? addDays(back, -1) : undefined)
      onClose()
      toast('Habit paused', {
        onUndo: () => void data.habits.resume(habit.id).catch(showProblem),
      })
    } catch (problem) {
      setError(problemOf(problem))
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pause this habit"
      description={`Paused days don’t break your streak.${ticked ? ' Today is already ticked, so the pause starts tomorrow.' : ''}`}
      footer={
        <Button type="submit" form={id}>
          Pause habit
        </Button>
      }
    >
      <form id={id} noValidate onSubmit={save} className="flex flex-col gap-4 pb-2">
        <SegmentedControl
          label="How long"
          hideLabel
          options={LENGTHS}
          value={length}
          onChange={(next) => {
            setLength(next)
            setError('')
          }}
        />
        {length === 'date' && (
          <TextField
            type="date"
            label="Start again on"
            min={addDays(firstDay, 1)}
            value={back}
            onChange={(event) => {
              setBack(event.target.value)
              setError('')
            }}
            error={error}
          />
        )}
      </form>
    </Sheet>
  )
}

function DeleteSheet({
  open,
  onClose,
  details: { habit },
  onArchive,
}: SheetProps & { onArchive: () => void }) {
  const data = useData()
  const navigate = useNavigate()
  const remove = async () => {
    onClose()
    // Leave first, so the page doesn't say the habit is gone for a moment.
    await navigate({ to: '/habits', replace: true })
    await change(
      () => data.habits.trash(habit.id),
      'Habit deleted',
      () => data.trash.restore('habits', habit.id),
    )
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Delete this habit?"
      description={
        habit.archivedAt
          ? 'It stays in the trash, in Settings, for 30 days. After that, its history is gone for good.'
          : 'It stays in the trash, in Settings, for 30 days. After that, its history is gone for good. Archiving hides it and keeps the history.'
      }
      footer={
        <>
          {!habit.archivedAt && (
            <Button
              onClick={() => {
                onClose()
                onArchive()
              }}
            >
              Archive instead
            </Button>
          )}
          <Button variant="danger" onClick={remove}>
            Delete habit
          </Button>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    />
  )
}
