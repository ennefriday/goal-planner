/**
 * What is pressed stays where it is until it is let go. A tap that ended on another place than it began would be lost.
 */
const moving = new Set<Animation>()
let pressed = false
let listening = false

const hold = () => {
  pressed = true
  for (const movement of moving) movement.pause()
}
const release = () => {
  // The click comes right after this.
  setTimeout(() => {
    pressed = false
    for (const movement of moving) movement.play()
  })
}

/** Starts to follow the finger. Call it before anything moves. */
export function followFinger() {
  if (listening) return
  listening = true
  addEventListener('pointerdown', hold, { capture: true, passive: true })
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, release, { capture: true, passive: true })
  }
}

export function pauseUnderFinger(movement: Animation) {
  moving.add(movement)
  if (pressed) movement.pause()
  const done = () => moving.delete(movement)
  movement.finished.then(done, done)
}
