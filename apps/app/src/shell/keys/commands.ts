/** What a key asks for. Which screen may do it is decided where the keys are heard. */
export type Command =
  | { does: 'search' }
  | { does: 'task' }
  | { does: 'today' }
  | { does: 'place'; at: number }
  | { does: 'list' }

export type Pressed = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>

/**
 * The letter as printed on the key, so that it follows the user's layout, as with AZERTY or Dvorak. A layout
 * without Latin letters, such as a Cyrillic or Greek one, goes by where the key sits.
 */
function letterOf({ key, code }: Pressed): string {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase()
  if (key.length !== 1 || key.charCodeAt(0) < 128) return ''
  return /^Key([A-Z])$/.exec(code)?.[1]?.toLowerCase() ?? ''
}

/** The digit typed, or else the top row's key: unshifted, AZERTY types other signs there. */
function digitOf({ key, code, shiftKey }: Pressed): number {
  if (/^[0-9]$/.test(key)) return Number(key)
  return shiftKey ? 0 : Number(/^Digit([0-9])$/.exec(code)?.[1] ?? 0)
}

export function commandOf(pressed: Pressed, mac: boolean, places: number): Command | null {
  const { key, ctrlKey, metaKey, altKey, shiftKey } = pressed
  // Ctrl+K on a Mac deletes to the end of the line, so there it is Cmd and nothing else.
  const held = mac ? metaKey && !ctrlKey : ctrlKey && !metaKey
  if (held && !altKey && !shiftKey && letterOf(pressed) === 'k') return { does: 'search' }
  if (ctrlKey || metaKey || altKey) return null
  // The sign itself: where it sits differs from one layout to the next.
  if (key === '?') return { does: 'list' }
  const letter = letterOf(pressed)
  if (letter === 'n') return { does: 'task' }
  if (letter === 't') return { does: 'today' }
  const at = digitOf(pressed)
  return at >= 1 && at <= places ? { does: 'place', at: at - 1 } : null
}

/** Inputs that take no text. A key pressed on one of them is a shortcut like anywhere else. */
const NOT_TEXT = ['button', 'checkbox', 'color', 'file', 'radio', 'range', 'reset', 'submit']

export function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element?.tagName) return false
  if (element.tagName === 'INPUT')
    return !NOT_TEXT.includes((element as HTMLInputElement).type ?? '')
  return (
    element.tagName === 'TEXTAREA' ||
    element.tagName === 'SELECT' ||
    element.isContentEditable === true
  )
}

/** A sheet, a dialog or a menu that is open, or a PIN that is asked for. */
export const COVERED =
  '[role="dialog"]:not([data-state="closed"]), [role="alertdialog"]:not([data-state="closed"]), [role="menu"], [data-pin]'
