import { CircleAlert, Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { IconButton } from './button'
import { cx } from './cx'

export type FieldText = {
  label: string
  /** One short line under the field. */
  help?: ReactNode
  /** What is wrong and how to fix it. Replaces the help line. */
  error?: string
}

export const BOX =
  'block w-full rounded-md border border-control bg-bg px-pad-md py-3 text-body text-ink caret-ink placeholder:text-muted placeholder:opacity-100 aria-invalid:border-ink aria-invalid:inset-ring-1 aria-invalid:inset-ring-ink disabled:bg-surface disabled:text-muted disabled:border-line'

export function useField(id: string | undefined, { help, error }: FieldText) {
  const own = useId()
  const fieldId = id ?? own
  const noteId = `${fieldId}-note`
  return {
    noteId,
    control: {
      id: fieldId,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error || help ? noteId : undefined,
    },
  }
}

/** What is wrong, for a choice that isn't a text field. An alert is read out when it appears. */
export function FieldError({ children }: { children: string }) {
  return (
    <p role="alert" className="flex gap-2 font-semibold text-ink text-label">
      <CircleAlert aria-hidden className="size-[1.3em] shrink-0" strokeWidth={2.2} />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  )
}

type FrameProps = FieldText & { id: string; noteId: string; children: ReactNode }

export function Frame({ id, noteId, label, help, error, children }: FrameProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold text-label">
        {label}
      </label>
      {children}
      <div id={noteId} className="text-label empty:hidden">
        {error ? <FieldError>{error}</FieldError> : help && <p className="text-muted">{help}</p>}
      </div>
    </div>
  )
}

type TextFieldProps = Omit<ComponentProps<'input'>, 'className'> & FieldText

export function TextField({ id, label, help, error, ...rest }: TextFieldProps) {
  const { noteId, control } = useField(id, { label, help, error })
  return (
    <Frame id={control.id} noteId={noteId} label={label} help={help} error={error}>
      <input autoComplete="off" {...rest} {...control} className={cx(BOX, 'min-h-13')} />
    </Frame>
  )
}

/** A password that can be shown. Give it `autoComplete`: `current-password` or `new-password`. */
export function PasswordField({
  id,
  label,
  help,
  error,
  ...rest
}: Omit<TextFieldProps, 'type'> & { autoComplete: string }) {
  const [shown, setShown] = useState(false)
  const { noteId, control } = useField(id, { label, help, error })
  return (
    <Frame id={control.id} noteId={noteId} label={label} help={help} error={error}>
      <div className="relative">
        <input
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...rest}
          {...control}
          type={shown ? 'text' : 'password'}
          className={cx(BOX, 'password min-h-13 pr-14')}
        />
        <div className="absolute inset-y-0 right-1 grid place-items-center">
          <IconButton
            icon={shown ? EyeOff : Eye}
            label={shown ? 'Hide password' : 'Show password'}
            onClick={() => setShown(!shown)}
          />
        </div>
      </div>
    </Frame>
  )
}

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'className'> & FieldText

export function TextArea({ id, label, help, error, rows = 4, ...rest }: TextAreaProps) {
  const { noteId, control } = useField(id, { label, help, error })
  return (
    <Frame id={control.id} noteId={noteId} label={label} help={help} error={error}>
      <textarea
        autoComplete="off"
        rows={rows}
        {...rest}
        {...control}
        style={{ minHeight: `calc(${rows * 1.5}rem + 2 * var(--spacing) * 3 + 2px)` }}
        // Grows with the text where the browser can, and scrolls inside after that.
        className={cx(BOX, 'field-sizing-content max-h-[60dvh] resize-none')}
      />
    </Frame>
  )
}
