import type { RoutineStep } from '@goalwren/data'
import { addAmount } from '@goalwren/domain'
import { NumberField } from '@goalwren/ui/components'
import type { RefObject } from 'react'

type AmountFieldProps = {
  ref: RefObject<HTMLInputElement | null>
  amount: NonNullable<RoutineStep['amount']>
  value: string
  wrong: boolean
  onChange: (value: string) => void
}

/** The day's total of a habit that counts. Left alone, Done means the whole of it. */
export const AmountField = ({ ref, amount, value, wrong, onChange }: AmountFieldProps) => (
  <div className="max-w-xs pt-2">
    <NumberField
      ref={ref}
      label={`So far today${amount.unit ? `, in ${amount.unit}` : ''}`}
      value={value}
      step={amount.step}
      add={addAmount}
      enterKeyHint="done"
      onFocus={(event) => event.target.select()}
      onChange={onChange}
      error={wrong ? 'Enter a number' : undefined}
    />
  </div>
)
