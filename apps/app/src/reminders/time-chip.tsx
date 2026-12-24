import { usePicked } from '../picked'

type TimeChipProps = {
  label: string
  value: string
  onChange: (time: string) => void
  invalid?: boolean
}

/** A time that a tap changes, small enough for the end of a line. There is always one. */
export function TimeChip({ label, value, onChange, invalid }: TimeChipProps) {
  const field = usePicked(value, (time) => time && onChange(time))
  return (
    <span className="pressable focus-ring-within flex animate-fade-in rounded-sm bg-surface">
      <input
        type="time"
        required
        aria-label={label}
        aria-invalid={invalid || undefined}
        className="time-chip"
        {...field}
      />
    </span>
  )
}
