import { useBackToClose } from '@goalwren/ui/components'
import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'

/** What the screen is about, in the middle of the room there is. */
export const Middle = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-1 flex-col justify-center py-8">{children}</div>
)

/** How long a second tap on Done is taken for part of the first, and not for the next step. */
const ONE_TAP = 300

/** True for a moment after a new step has come. The end counts as one, unless the run opened on it. */
export function useSettling(step: string, first = step) {
  const [settled, setSettled] = useState(first)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(step), ONE_TAP)
    return () => clearTimeout(timer)
  }, [step])
  return settled !== step
}

/** One entry in the history for each step passed, so the phone's back button goes through them. */
export const Way = ({ count, onBack }: { count: number; onBack?: () => void }) =>
  Array.from({ length: count }, (_, place) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: they only differ by how many there are
    <WayBack key={place} onBack={onBack} />
  ))

function WayBack({ onBack }: { onBack?: () => void }) {
  useBackToClose(true, () => onBack?.())
  return null
}

const QUIET =
  'pressable flex min-h-12 items-center gap-2 rounded-md px-3 font-bold text-ink -outline-offset-3'

export const QuietButton = ({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) => (
  <button type="button" onClick={onClick} className={QUIET}>
    {children}
  </button>
)

export const BackButton = ({ onClick }: { onClick: () => void }) => (
  <QuietButton onClick={onClick}>
    <ArrowLeft aria-hidden className="size-5" strokeWidth={2.2} />
    Back
  </QuietButton>
)
