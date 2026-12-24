import type { HabitSummary } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { findLines, timeWords } from '@goalwren/domain'
import { AreaIcon, Button, Sheet, TextField, TickMark } from '@goalwren/ui/components'
import { useState } from 'react'
import { areaOf } from '../habits/area'

/** With more than this, the list can be searched. */
const FEW = 7

type Choice = { id: string; title: string }

type HabitPickerProps = {
  open: boolean
  onClose: () => void
  /** The habits that are in the routine already. */
  chosen: string[]
  onChoose: (habit: Choice, on: boolean) => void
}

/** The user's habits, to tick those that belong in the routine. Each tick counts at once. */
export function HabitPicker({ open, onClose, chosen, onChoose }: HabitPickerProps) {
  const { value: habits } = useLive((data) => data.habits.list(), [])
  const [typed, setTyped] = useState('')
  const running = (habits ?? [])
    .filter(({ status }) => status !== 'ended')
    .map((item) => ({ id: item.habit.id, title: item.habit.name, under: [], item }))
  const shown = typed.trim() ? findLines(running, typed).map(({ item }) => item) : running
  const close = () => {
    setTyped('')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Your habits"
      description={running.length > 0 && 'They are added in the order you choose them.'}
      footer={<Button onClick={close}>Done</Button>}
    >
      {running.length > FEW && (
        <div className="pb-3">
          <TextField
            type="search"
            label="Search"
            enterKeyHint="search"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
      )}
      {habits && running.length === 0 && (
        <p className="pb-3 text-muted">You have no habits yet. You can type the steps instead.</p>
      )}
      <ul aria-label="Habits" className="-mx-2">
        {shown.map(({ id, title, item }) => (
          <li key={id}>
            <HabitChoice
              item={item}
              checked={chosen.includes(id)}
              onChange={(on) => onChoose({ id, title }, on)}
            />
          </li>
        ))}
      </ul>
      {typed.trim() && shown.length === 0 && (
        <p role="status" className="text-muted">
          Nothing by that name.
        </p>
      )}
    </Sheet>
  )
}

type HabitChoiceProps = { item: HabitSummary; checked: boolean; onChange: (on: boolean) => void }

/** A real checkbox lies over the line, so keyboards and screen readers just work. */
function HabitChoice({ item: { habit, times, area: of }, checked, onChange }: HabitChoiceProps) {
  const { area, areaName, areaIcon } = areaOf(of)
  return (
    <label className="pressable focus-ring-within flex min-h-14 items-center gap-3 rounded-md px-2 py-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
      />
      <span
        data-area={area}
        className="grid size-10 shrink-0 place-items-center rounded-sm bg-area-tint"
      >
        <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words font-semibold leading-snug">{habit.name}</span>
        {times.length > 0 && (
          <span className="block text-label text-muted">
            {times.map(({ time }) => timeWords(time)).join(', ')}
          </span>
        )}
      </span>
      <TickMark done={checked} filled />
    </label>
  )
}
