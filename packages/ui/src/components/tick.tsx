import { Check } from 'lucide-react'
import { useId } from 'react'
import type { Area } from '../areas'
import { cx } from './cx'

/** The mark alone: an open ring that turns into a check. The control around it says the state. */
export function TickMark({ done, filled = false }: { done: boolean; filled?: boolean }) {
  const move = 'transition-[opacity,transform] duration-(--time-tick) ease-out'
  return (
    <span aria-hidden className="relative grid size-7 shrink-0 place-items-center">
      <span
        className={cx(
          'absolute inset-0.5 rounded-full border-2 transition-opacity duration-(--time-tick) ease-out',
          done && 'opacity-0',
        )}
      />
      <span
        className={cx(
          'grid size-full place-items-center rounded-full',
          move,
          filled && 'fill bg-(--tick-fill,var(--primary)) text-(--tick-on,var(--on-primary))',
          !done && 'scale-80 opacity-0',
        )}
      >
        <Check className={filled ? 'size-[70%]' : 'size-full'} strokeWidth={filled ? 3.2 : 2.8} />
      </span>
    </span>
  )
}

type TickProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Fills with the area's colour. Without it the tick is ink. */
  area?: Area
  disabled?: boolean
}

/** A checkbox for steps and checklists. */
export function Tick({ label, checked, onChange, area, disabled }: TickProps) {
  const id = useId()
  return (
    <div
      data-area={area}
      className={cx(
        'pressable focus-ring-within flex min-h-11 items-center gap-3 rounded-sm',
        area && '[--tick-fill:var(--area)] [--tick-on:var(--on-area)]',
        disabled && 'text-muted',
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none disabled:cursor-default"
      />
      <TickMark done={checked} filled />
      <label htmlFor={id} className="min-w-0 break-words py-2 font-semibold">
        {label}
      </label>
    </div>
  )
}
