import { useData } from '@goalwren/data/react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, Sprout } from 'lucide-react'
import { showProblem } from '../problem'

/** Opens the welcome once more, from its first step. What it makes then is added to what there is. */
export function SeeWelcomeAgain() {
  const { welcome } = useData()
  const navigate = useNavigate()
  const open = async () => {
    try {
      await welcome.again()
      await navigate({ to: '/welcome' })
    } catch (error) {
      showProblem(error)
    }
  }
  return (
    <button
      type="button"
      onClick={open}
      className="pressable flex min-h-14 w-full items-center gap-4 rounded-md px-2 text-left font-semibold"
    >
      <Sprout aria-hidden className="size-6 shrink-0" strokeWidth={2} />
      <span className="min-w-0 flex-1 break-words">See the welcome again</span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={2.2} />
    </button>
  )
}
