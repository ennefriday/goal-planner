/** Movement by script, for what CSS can't do: things that leave, and things that change places. */

/** In milliseconds, the same as in tokens.css. */
export const TIMES = { tick: 180, sheet: 240, roll: 320, reward: 400, icon: 420 }
export const EASE = { out: 'cubic-bezier(0.2, 0.8, 0.2, 1)', pop: 'cubic-bezier(0.3, 1.5, 0.5, 1)' }

/** The user asked for less motion, so nothing moves. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * For a `ref`: what leaves the page sinks and fades instead of vanishing. A copy does it, which nobody can touch or
 * hear, so the page itself is already as it will be.
 */
export function sinkAway(node: HTMLElement | null) {
  if (!node) return
  return () => {
    const around = node.parentElement
    if (!around || isStill()) return
    const copy = node.cloneNode(true) as HTMLElement
    const { left, top, width } = node.getBoundingClientRect()
    queueMicrotask(() => {
      // Nothing took its place, and it is really gone: while developing, React also calls this for what stays.
      if (node.isConnected || around.childElementCount > 0) return
      copy.inert = true
      copy.ariaHidden = 'true'
      for (const name of ['data-toast', 'data-reward']) copy.removeAttribute(name)
      Object.assign(copy.style, {
        position: 'fixed',
        inset: `${top}px auto auto ${left}px`,
        width: `${width}px`,
        margin: '0',
        animation: 'none',
        pointerEvents: 'none',
        zIndex: '9',
      })
      document.body.append(copy)
      const leaving = copy.animate(
        { opacity: 0, translate: '0 12px' },
        { duration: TIMES.tick, easing: EASE.out, fill: 'forwards' },
      )
      leaving.onfinish = () => copy.remove()
    })
  }
}
