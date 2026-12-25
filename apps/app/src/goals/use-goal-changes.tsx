import type { GoalDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import type { Day } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { dismissToast, toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { showProblem } from '../problem'
import { Celebration } from './celebration'
import { DeleteSheet } from './delete-sheet'
import { ColourSheet } from './goal-colour'
import { HabitsQuestion } from './habits-question'

export type GoalChanges = ReturnType<typeof useGoalChanges>

type Question = 'hold' | 'resume' | 'delete' | 'celebrate' | 'colour'

/**
 * What can happen to a whole goal, and the sheets that go with it. A change is made at once and offers Undo.
 * Only deleting asks first, and a goal with habits asks what happens to those.
 */
export function useGoalChanges(details: GoalDetails, today: Day) {
  const data = useData()
  const navigate = useNavigate()
  const [asked, setAsked] = useState<{ question: Question; open: boolean }>({
    question: 'hold',
    open: false,
  })
  /** What a completed goal was before, for the celebration's Undo. */
  const [before, setBefore] = useState<GoalDetails['goal']['status']>('in_progress')
  const { goal, habits, counts } = details
  const { id, status } = goal
  const { goals } = data
  const running = habits.filter((habit) => habit.status === 'active')
  const paused = habits.filter((habit) => habit.status === 'paused')

  const ask = (question: Question) => setAsked({ question, open: true })
  const close = () => setAsked((now) => ({ ...now, open: false }))

  /** Saves a change, then says so with a way back. */
  const change = async (
    work: () => Promise<unknown>,
    done: string,
    undo: () => Promise<unknown>,
  ) => {
    try {
      await work()
      toast(done, { onUndo: () => void undo().catch(showProblem) })
    } catch (error) {
      showProblem(error)
    }
  }
  const back = (options = {}) => goals.setStatus(id, status, options)

  const setHold = (withHabits: boolean) => {
    close()
    let changed: string[] = []
    return change(
      async () => {
        changed = await goals.setStatus(id, 'on_hold', { pauseHabits: withHabits })
      },
      withHabits ? 'Goal on hold, habits paused' : 'Goal on hold',
      () => back({ resumeHabits: changed }),
    )
  }
  const setGoing = (withHabits: boolean) => {
    close()
    let changed: string[] = []
    return change(
      async () => {
        changed = await goals.setStatus(id, 'in_progress', { resumeHabits: withHabits })
      },
      withHabits ? 'Goal and habits resumed' : 'Goal resumed',
      () => back({ pauseHabits: changed }),
    )
  }

  const duplicate = async () => {
    try {
      const copy = await goals.duplicate(id)
      await navigate({ to: '/goals/$id', params: { id: copy } })
      toast('Goal duplicated', {
        onUndo: async () => {
          await navigate({ to: '/goals/$id', params: { id }, replace: true })
          await goals.trash(copy, { withItems: true }).catch(showProblem)
        },
      })
    } catch (error) {
      showProblem(error)
    }
  }

  const remove = async (withItems: boolean) => {
    close()
    // Leave first, so the page doesn't say the goal is gone for a moment.
    await navigate({ to: '/goals', replace: true })
    await change(
      () => goals.trash(id, { withItems }),
      'Goal deleted',
      () => data.trash.restore('goals', id),
    )
  }

  const complete = async () => {
    try {
      await goals.setStatus(id, 'completed')
      tapFeedback()
      setBefore(status)
      ask('celebrate')
    } catch (error) {
      showProblem(error)
    }
  }

  const setColour = (color: typeof goal.color) => {
    close()
    const old = goal.color ?? null
    if (color === old) return
    return change(
      () => goals.update(id, { color }),
      'Colour changed',
      () => goals.update(id, { color: old }),
    )
  }

  const isOpen = (question: Question) => asked.open && asked.question === question
  const archive = () =>
    void change(
      () => goals.archive(id),
      'Goal archived',
      () => goals.unarchive(id),
    )

  return {
    hold: () => (running.length > 0 ? ask('hold') : void setHold(false)),
    resume: () => (paused.length > 0 ? ask('resume') : void setGoing(false)),
    complete: () => void complete(),
    cancel: () => void change(() => goals.setStatus(id, 'cancelled'), 'Goal cancelled', back),
    reopen: () => void change(() => goals.setStatus(id, 'in_progress'), 'Goal reopened', back),
    archive,
    unarchive: () =>
      void change(
        () => goals.unarchive(id),
        'Goal is back',
        () => goals.archive(id),
      ),
    duplicate: () => void duplicate(),
    askDelete: () => ask('delete'),
    askColour: () => {
      dismissToast() // it would cover the colours
      ask('colour')
    },
    sheets: (
      <>
        <HabitsQuestion
          open={isOpen('hold')}
          onClose={close}
          title="Put this goal on hold"
          count={running.length}
          verb="Pause"
          leave="Keep them running"
          onAnswer={(yes) => void setHold(yes)}
        />
        <HabitsQuestion
          open={isOpen('resume')}
          onClose={close}
          title="Resume this goal"
          count={paused.length}
          verb="Resume"
          leave="Leave them paused"
          onAnswer={(yes) => void setGoing(yes)}
        />
        <ColourSheet
          goal={goal}
          open={isOpen('colour')}
          onClose={close}
          onChoose={(colour) => void setColour(colour)}
        />
        <DeleteSheet
          goal={goal}
          counts={counts}
          open={isOpen('delete')}
          onClose={close}
          onDelete={(withItems) => void remove(withItems)}
          onArchive={archive}
        />
        <Celebration
          details={details}
          today={today}
          open={isOpen('celebrate')}
          onClose={close}
          onUndo={() => {
            close()
            void goals.setStatus(id, before).catch(showProblem)
          }}
        />
      </>
    ),
  }
}
