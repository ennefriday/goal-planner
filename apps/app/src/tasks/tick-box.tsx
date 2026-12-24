import { cx, TickMark } from '@goalwren/ui/components'

type TickBoxProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A round checkbox in the colour of the `data-area` around it. Pale until it is ticked. */
export const TickBox = ({ label, checked, onChange }: TickBoxProps) => (
  <span
    className={cx(
      'pressable focus-ring-within grid size-11 shrink-0 place-items-center rounded-full',
      '[--tick-fill:var(--area)] [--tick-on:var(--on-area)]',
    )}
  >
    <span aria-hidden className="absolute size-6 rounded-full bg-area-tint" />
    <TickMark done={checked} filled />
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
    />
  </span>
)
