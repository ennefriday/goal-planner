import { Minus, Plus } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cx } from './cx'
import { BOX, type FieldText, Frame, useField } from './field'

type NumberFieldProps = Omit<ComponentProps<'input'>, 'className' | 'value' | 'onChange' | 'step'> &
  FieldText & {
    /** As typed, so "2," can become "2,5". */
    value: string
    onChange: (value: string) => void
    min?: number
    max?: number
    /** What one press of a side button adds or takes away. */
    step?: number
    /** How to add, for fractions that plain addition would get wrong. */
    add?: (value: number, by: number) => number
  }

const STEP =
  'pressable grid size-13 max-w-1/4 shrink-0 place-items-center rounded-md bg-surface text-ink aria-disabled:cursor-default aria-disabled:opacity-40'

/** A number to type, with a button on each side for one less and one more. */
export function NumberField({
  id,
  label,
  help,
  error,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step: size = 1,
  add = (number, by) => number + by,
  ...rest
}: NumberFieldProps) {
  const { noteId, control } = useField(id, { label, help, error })
  const now = Number(value.replace(',', '.')) || 0
  const step = (by: number, name: string, Icon: typeof Plus) => {
    const next = Math.min(max, Math.max(min, add(now, by)))
    const stuck = value !== '' && next === now
    return (
      <button
        type="button"
        aria-label={`${name}: ${label}`}
        aria-controls={control.id}
        aria-disabled={stuck || undefined}
        onClick={() => !stuck && onChange(String(next))}
        className={STEP}
      >
        <Icon aria-hidden className="size-5" strokeWidth={2.2} />
      </button>
    )
  }
  return (
    <Frame id={control.id} noteId={noteId} label={label} help={help} error={error}>
      <div className="flex gap-2">
        {step(-size, size === 1 ? 'One less' : `${size} less`, Minus)}
        <input
          autoComplete="off"
          inputMode="decimal"
          {...rest}
          {...control}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cx(BOX, 'min-h-13 min-w-0 text-center font-bold')}
        />
        {step(size, size === 1 ? 'One more' : `${size} more`, Plus)}
      </div>
    </Frame>
  )
}
