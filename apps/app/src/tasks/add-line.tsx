import { CornerDownLeft, Plus } from 'lucide-react'
import type { MouseEvent } from 'react'

type AddLineProps = {
  label: string
  text: string
  onText: (text: string) => void
  /** Enter. */
  onAdd: () => void
  onFocus?: () => void
  onBlur?: () => void
}

/** Taps here leave the cursor in the field, so the phone's keyboard stays open. */
export const keepKeyboard = (event: MouseEvent) => event.preventDefault()

/** A line that takes one name after another. */
export const AddLine = ({ label, text, onText, onAdd, onFocus, onBlur }: AddLineProps) => (
  <form
    onSubmit={(event) => {
      event.preventDefault()
      onAdd()
    }}
    className="focus-ring-within relative flex min-h-13 items-center rounded-md bg-surface pr-1 pl-pad-md"
  >
    <Plus aria-hidden className="size-6 shrink-0 text-muted" strokeWidth={2} />
    <input
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      // Not "done": that closes the keyboard on some phones.
      enterKeyHint="enter"
      value={text}
      onChange={(event) => onText(event.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      className="min-h-13 min-w-0 flex-1 bg-transparent px-3 font-semibold caret-ink outline-none placeholder:font-medium placeholder:text-muted placeholder:opacity-100"
    />
    {text.trim() && (
      <button
        type="submit"
        aria-label="Add"
        onMouseDown={keepKeyboard}
        className="pressable grid size-11 shrink-0 animate-fade-in place-items-center rounded-sm bg-primary text-on-primary"
      >
        <CornerDownLeft aria-hidden className="size-5" strokeWidth={2.4} />
      </button>
    )}
  </form>
)
