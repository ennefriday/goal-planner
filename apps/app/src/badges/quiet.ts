/** How long nobody has touched anything before something may rise over the screen. Longer than between two taps. */
const QUIET = 1000

const EVENTS = ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'input', 'scroll'] as const

const TYPED_IN =
  'textarea, select, [contenteditable="true"], input:not([type=checkbox], [type=radio], [type=range])'

/** Nobody is typing, no sheet is open, and no message has a button to reach for. */
const isFree = () =>
  document.visibilityState === 'visible' &&
  !document.activeElement?.matches(TYPED_IN) &&
  !document.querySelector('[role=dialog], [role=alertdialog], [data-toast] [data-toast]')

/** Calls `then` once the user has been still for a moment, with nothing else in front of them. Returns a way to stop. */
export function whenQuiet(then: () => void): () => void {
  let pressed = false
  let timer: ReturnType<typeof setTimeout>
  const stop = () => {
    clearTimeout(timer)
    for (const type of EVENTS) removeEventListener(type, wait, { capture: true })
  }
  const start = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (pressed || !isFree()) return start()
      stop()
      then()
    }, QUIET)
  }
  function wait({ type }: Event) {
    if (type.startsWith('pointer')) pressed = type === 'pointerdown'
    start()
  }
  for (const type of EVENTS) addEventListener(type, wait, { capture: true, passive: true })
  start()
  return stop
}
