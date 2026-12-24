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
      className="pressable group flex min-h-14 w-full items-center gap-3 border-line border-t py-pad-sm text-left font-semibold"
    >
      <Sprout
        aria-hidden
        className="size-5 shrink-0 transition-[scale,rotate] duration-(--time-tick) ease-out group-hover:-rotate-6 group-active:scale-80"
        strokeWidth={2}
      />
      <span className="min-w-0 flex-1 break-words">See the welcome again</span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 transition-transform duration-(--time-tick) ease-out group-hover:translate-x-0.5 group-active:translate-x-1"
        strokeWidth={2.4}
      />
    </button>
  )
}
