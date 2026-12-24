import { type ChangeEvent, useState } from 'react'

/**
 * For the device's own date and time fields. A half-typed value waits until it is whole, and is dropped otherwise.
 * An empty field gives null, unless the field is `required`: then what it had comes back.
 */
export function usePicked(stored: string | null, onPick: (value: string | null) => void) {
  const [half, setHalf] = useState<string | null>(null)
  return {
    value: half ?? stored ?? '',
    onChange: ({ target: { value, validity } }: ChangeEvent<HTMLInputElement>) => {
      if (!validity.valid) return setHalf(value)
      setHalf(null)
      onPick(value || null)
    },
    onBlur: () => setHalf(null),
  }
}
