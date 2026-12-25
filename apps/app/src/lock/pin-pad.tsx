import { cx } from '@goalwren/ui/components'
import { Delete, Fingerprint } from 'lucide-react'
import { type ReactNode, useEffect, useEffectEvent } from 'react'

const KEY =
  'pressable grid h-15 place-items-center rounded-md bg-surface font-bold text-title aria-disabled:cursor-default aria-disabled:opacity-40'
const SIDE_KEY = cx(KEY, 'bg-transparent')
export const MOST = 6
export const LEAST = 4

type PinPadProps = {
  /** What is typed so far. */
  value: string
  onChange: (value: string) => void
  /** How many digits the PIN has, once that is known. */
  digits?: number
  disabled?: boolean
  /** Changes with each wrong try, which shakes the dots. */
  wrong?: number
  onFingerprint?: () => void
  /** What went wrong, or how long to wait. Keeps its place while empty. */
  message?: ReactNode
}

/** Numbers to tap. A keyboard works too, without choosing a field first. */
export function PinPad({
  value,
  onChange,
  digits,
  disabled = false,
  wrong = 0,
  onFingerprint,
  message,
}: PinPadProps) {
  const most = digits || MOST
  const add = (digit: string) => {
    if (!disabled && value.length < most) onChange(value + digit)
  }
  const remove = () => {
    if (!disabled) onChange(value.slice(0, -1))
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (/^\d$/.test(event.key)) add(event.key)
    else if (event.key === 'Backspace') remove()
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    addEventListener('keydown', listen)
    return () => removeEventListener('keydown', listen)
  }, [])

  const dots = digits || Math.max(LEAST, value.length)
  return (
    // While this is up, digits are the PIN, and no key does anything else.
    <div data-pin className="flex w-full max-w-72 flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <p className="sr-only" role="status">
          {value.length} of {digits || `${LEAST} to ${MOST}`} digits
        </p>
        <div key={wrong} aria-hidden className={cx('flex h-4 gap-4', wrong > 0 && 'animate-shake')}>
          {Array.from({ length: dots }, (_, n) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: dots have no other name than their place
              key={n}
              className={cx(
                'size-4 rounded-full border-2 border-control',
                n < value.length && 'border-ink bg-ink',
              )}
            />
          ))}
        </div>
        <div className="min-h-11 text-center text-label">{message}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            aria-disabled={disabled || undefined}
            onClick={() => add(digit)}
            className={KEY}
          >
            {digit}
          </button>
        ))}
        {onFingerprint ? (
          <button
            type="button"
            aria-label="Use fingerprint"
            onClick={onFingerprint}
            className={SIDE_KEY}
          >
            <Fingerprint aria-hidden className="size-7" strokeWidth={2} />
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          aria-disabled={disabled || undefined}
          onClick={() => add('0')}
          className={KEY}
        >
          0
        </button>
        <button
          type="button"
          aria-label="Delete the last digit"
          aria-disabled={disabled || value === '' || undefined}
          onClick={remove}
          className={SIDE_KEY}
        >
          <Delete aria-hidden className="size-6" strokeWidth={2} />
        </button>
      </div>
    </div>
  )
}
