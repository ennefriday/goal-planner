/**
 * Does something once the finger or mouse button that is down now has been lifted, or at once if none is. For
 * changes on leaving a field: what moves between press and release makes the tap miss.
 */
export function afterPress(run: () => void) {
  if (!pressed) return run()
  waiting.push(run)
}

let pressed = false
let waiting: (() => void)[] = []

const press = () => {
  pressed = true
}
addEventListener('pointerdown', press, { capture: true })
for (const type of ['pointerup', 'pointercancel']) {
  const release = () => {
    pressed = false
    const ready = waiting
    waiting = []
    // The click itself comes right after the release.
    setTimeout(() => {
      for (const run of ready) run()
    })
  }
  addEventListener(type, release, { capture: true })
}
