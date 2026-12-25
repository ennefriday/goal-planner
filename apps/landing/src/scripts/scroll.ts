import { clamp } from '../lib/ease'

const listeners: (() => void)[] = []
let queued = false

function tell() {
  queued = false
  for (const listener of listeners) listener()
}

/** Once in a frame, however often the page says that it moved. */
export function scrolled() {
  if (queued) return
  queued = true
  requestAnimationFrame(tell)
}

export function onScroll(listener: () => void) {
  listeners.push(listener)
  listener()
}

addEventListener('scroll', scrolled, { passive: true })
addEventListener('resize', scrolled)

/** How far a tall section has gone by, from 0 to 1, and whether any of it is on the screen. */
export function progressOf(section: HTMLElement): { at: number; seen: boolean } {
  const { top, bottom, height } = section.getBoundingClientRect()
  const way = height - innerHeight
  return { at: way > 0 ? clamp(-top / way) : 0, seen: top < innerHeight && bottom > 0 }
}
