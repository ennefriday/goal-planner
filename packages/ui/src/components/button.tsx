import { LoaderCircle, type LucideIcon, Trash2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'quiet' | 'danger'

const LOOK: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary',
  quiet: 'bg-surface text-ink',
  // Coral means Health, so danger is an outline, a bin and plain words instead of red.
  danger: 'border-2 border-ink text-ink',
}

/** The look of a button, for links that need it. */
export const buttonClass = (variant: ButtonVariant = 'primary') =>
  cx(
    'pressable inline-flex min-h-13 items-center justify-center rounded-md px-pad-lg py-pad-sm text-center font-bold text-body aria-disabled:cursor-default',
    LOOK[variant],
  )

/** The look of an icon button, for links that need it. */
export const iconButtonClass =
  'pressable grid size-11 shrink-0 place-items-center rounded-md text-ink aria-disabled:cursor-default aria-disabled:opacity-40'

type ButtonProps = Omit<ComponentProps<'button'>, 'className' | 'disabled'> & {
  variant?: ButtonVariant
  icon?: LucideIcon
  /** Shows a spinner in place of the label. The button keeps its size and its focus. */
  loading?: boolean
  disabled?: boolean
  /** Fills the width it is given. */
  wide?: boolean
}

export function Button({
  variant = 'primary',
  icon: Icon = variant === 'danger' ? Trash2 : undefined,
  loading = false,
  disabled = false,
  wide = false,
  type = 'button',
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const off = loading || disabled
  return (
    <button
      {...rest}
      type={type}
      // Not the disabled attribute: that would drop keyboard focus in the middle of a save.
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
      onClick={off ? (event) => event.preventDefault() : onClick}
      className={cx(buttonClass(variant), wide && 'w-full', disabled && !loading && 'opacity-40')}
    >
      <span className={cx('flex min-w-0 items-center gap-2', loading && 'opacity-0')}>
        {Icon && <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />}
        <span className="min-w-0 break-words">{children}</span>
      </span>
      {loading && (
        <span className="absolute inset-0 grid place-items-center">
          <LoaderCircle aria-hidden className="size-6 animate-spin" strokeWidth={2.4} />
        </span>
      )}
    </button>
  )
}

type FloatingButtonProps = Omit<ComponentProps<'button'>, 'className' | 'children'> & {
  icon: LucideIcon
  label: string
}

/** The one thing a phone screen is most often opened to do. It floats above the tabs, at the bottom right. */
export function FloatingButton({
  icon: Icon,
  label,
  type = 'button',
  ...rest
}: FloatingButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      data-floating
      className="pressable fixed! right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 grid size-14 place-items-center rounded-md bg-primary text-on-primary shadow-float desk:hidden"
    >
      <Icon aria-hidden className="size-6" strokeWidth={2.4} />
    </button>
  )
}

type IconButtonProps = Omit<
  ComponentProps<'button'>,
  'className' | 'disabled' | 'children' | 'aria-label'
> & {
  icon: LucideIcon
  /** What the button does. Read aloud, and shown when a mouse rests on it. */
  label: string
  disabled?: boolean
}

export function IconButton({
  icon: Icon,
  label,
  disabled = false,
  type = 'button',
  onClick,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      aria-disabled={disabled || undefined}
      onClick={disabled ? (event) => event.preventDefault() : onClick}
      className={iconButtonClass}
    >
      <Icon aria-hidden className="size-6" strokeWidth={2} />
    </button>
  )
}
