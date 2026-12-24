import type { DayPlan } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { checkInCard, type Hint } from '@goalwren/domain'
import { IconButton, toast } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { Flag, type LucideIcon, NotebookPen, Repeat, Smile, X } from 'lucide-react'
import { usePartOfDay } from '../check-in/use-part-of-day'
import { usePutAway } from '../check-in/use-put-away'
import { useAddGoal } from '../goals/add-goal'
import { showProblem } from '../problem'
import './next-hint.css'

const HINTS: Record<Hint, { icon: LucideIcon; words: string }> = {
  goal: { icon: Flag, words: 'Add a goal to aim for' },
  habit: { icon: Repeat, words: 'Add one small habit' },
  check_in: { icon: Smile, words: 'Take a minute to check in' },
  journal: { icon: NotebookPen, words: 'Write your first journal line' },
}

/** Shows where the check-in is, at the top of the same screen. */
function pointAtCheckIn() {
  const card = document.querySelector<HTMLElement>('section[aria-label="Check-in"]')
  if (!card) return
  card.removeAttribute('data-nudged')
  card.scrollIntoView({ block: 'center' })
  card.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
  // Measuring it in between starts the movement again on a second tap.
  card.getBoundingClientRect()
  card.setAttribute('data-nudged', '')
}

/** One quiet line at the end of Today, for the first two weeks: the next useful thing that is still missing. */
export function NextHint({ plan, onHabit }: { plan: DayPlan; onHabit: () => void }) {
  const { welcome } = useData()
  const navigate = useNavigate()
  const { add: addGoal, sheet } = useAddGoal()
  const part = usePartOfDay(plan.day)
  const { away } = usePutAway(plan.day)
  const canCheckIn = checkInCard(part, plan.checkIn, away) !== null
  const { value: hint } = useLive((data) => data.welcome.hint({ canCheckIn }), [canCheckIn])

  const act: Record<Hint, () => void> = {
    goal: addGoal,
    habit: onHabit,
    check_in: pointAtCheckIn,
    journal: () => void navigate({ to: '/journal/new' }),
  }
  const putAway = async () => {
    try {
      await welcome.setHints(false)
      toast('No more hints', { onUndo: () => void welcome.setHints(true).catch(showProblem) })
    } catch (error) {
      showProblem(error)
    }
  }
  const Icon = hint && HINTS[hint].icon
  return (
    <>
      {Icon && (
        <div data-glide="next-hint" className="-mx-2 flex max-w-xl animate-fade-in items-center">
          <button
            type="button"
            onClick={act[hint]}
            className="pressable flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 text-left font-semibold text-muted"
          >
            <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />
            <span className="min-w-0 break-words">{HINTS[hint].words}</span>
          </button>
          <IconButton icon={X} label="No more hints" onClick={putAway} />
        </div>
      )}
      {sheet}
    </>
  )
}
