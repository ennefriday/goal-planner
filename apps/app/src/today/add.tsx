import { Sheet } from '@goalwren/ui/components'
import { Check, type LucideIcon, Repeat } from 'lucide-react'
import { useState } from 'react'
import { useAddHabit } from '../habits/add-habit'

/** The add button of Today: one short question, then the right form. */
export function useAdd(addTask: () => void) {
  const [asking, setAsking] = useState(false)
  const { add: addHabit, sheet: habitSheet } = useAddHabit()
  const choose = (then: () => void) => () => {
    setAsking(false)
    then()
  }
  const sheets = (
    <>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Add">
        <div className="flex flex-col gap-2.5">
          <Kind
            icon={Repeat}
            name="Habit"
            detail="Something you do again and again"
            onClick={choose(addHabit)}
          />
          <Kind icon={Check} name="Task" detail="Something you do once" onClick={choose(addTask)} />
        </div>
      </Sheet>
      {habitSheet}
    </>
  )
  return { add: () => setAsking(true), addHabit, sheets }
}

type KindProps = { icon: LucideIcon; name: string; detail: string; onClick: () => void }

const Kind = ({ icon: Icon, name, detail, onClick }: KindProps) => (
  <button
    type="button"
    onClick={onClick}
    className="pressable flex min-h-18 items-center gap-4 rounded-md bg-surface px-pad-md py-3 text-left"
  >
    <Icon aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
    <span className="min-w-0">
      <span className="block font-bold">{name}</span>
      <span className="block text-label text-muted">{detail}</span>
    </span>
  </button>
)
