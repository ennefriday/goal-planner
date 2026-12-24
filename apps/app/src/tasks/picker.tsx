import { TextField } from '@goalwren/ui/components'
import type { ComponentProps } from 'react'
import { usePicked } from '../picked'

type PickerProps = Omit<ComponentProps<typeof TextField>, 'value' | 'onChange' | 'onBlur'> & {
  stored: string | null
  onPick: (value: string | null) => void
}

/** The device's own date or time field. */
export function Picker({ stored, onPick, ...rest }: PickerProps) {
  return <TextField {...rest} {...usePicked(stored, onPick)} />
}
