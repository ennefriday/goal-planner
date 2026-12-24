import { type MouseEvent, type PointerEvent, useRef } from 'react'

/** The phone's own back gesture begins here. */
const EDGE = 24
/** Less than this is a tap. */
const SLIP = 10
/** How far a finger goes for another week or month, or how fast in pixels per millisecond. */
const [FAR, FAST] = [56, 0.4]

/**
 * Follows a finger that goes sideways over an element, by `--drag` on it, and says which way it went. The element
 * needs `touch-action: pan-y`: the browser then keeps scrolling up and down to itself, and cancels the press.
 */
export function useSwipe(onSwipe: (by: 1 | -1) => void) {
  const press = useRef<{ x: number; at: number; by: number } | null>(null)
  const swiped = useRef(false)

  const move = (event: PointerEvent<HTMLElement>) => {
    const { current } = press
    if (!current) return
    current.by = event.clientX - current.x
    if (!swiped.current && Math.abs(current.by) < SLIP) return
    swiped.current = true
    event.currentTarget.dataset.swiping = ''
    event.currentTarget.style.setProperty('--drag', `${current.by}px`)
  }
  const end = (event: PointerEvent<HTMLElement>) => {
    const { current } = press
    press.current = null
    const { dataset, style } = event.currentTarget
    delete dataset.swiping
    const back = () => style.removeProperty('--drag')
    if (!current || !swiped.current || event.type === 'pointercancel') return back()
    const speed = Math.abs(current.by) / Math.max(1, event.timeStamp - current.at)
    if (Math.abs(current.by) <= FAR && speed <= FAST) return back()
    onSwipe(current.by < 0 ? 1 : -1)
    // What comes next takes it off by itself. If nothing does, as after the last month, the days go back.
    setTimeout(back, 300)
  }
  return {
    onPointerDown: ({ pointerType, isPrimary, clientX, timeStamp }: PointerEvent) => {
      swiped.current = false
      const isInside = clientX > EDGE && clientX < innerWidth - EDGE
      press.current =
        pointerType === 'touch' && isPrimary && isInside
          ? { x: clientX, at: timeStamp, by: 0 }
          : null
    },
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    /** The click at the end of a swipe is not a tap on a day. */
    onClickCapture: (event: MouseEvent) => {
      if (swiped.current && event.detail > 0) event.stopPropagation()
      swiped.current = false
    },
  }
}
