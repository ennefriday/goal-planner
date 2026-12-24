import { type MouseEvent, type PointerEvent, useEffect, useRef } from 'react'

const HOLD_MS = 450
/** A finger is never quite still. Further than this it is scrolling. */
const SLIP = 10

/** Press and hold, or right-click. The tap that ends a hold doesn't count as a click. */
export function useHold(onHold: (() => void) | undefined) {
  const press = useRef({ timer: 0, x: 0, y: 0, held: false })
  const stop = () => clearTimeout(press.current.timer)
  useEffect(() => () => clearTimeout(press.current.timer), [])
  if (!onHold) return undefined

  const hold = () => {
    stop()
    if (press.current.held) return
    press.current.held = true
    onHold()
  }
  return {
    onPointerDown: ({ button, clientX, clientY }: PointerEvent) => {
      stop()
      press.current = { timer: 0, x: clientX, y: clientY, held: false }
      if (button === 0) press.current.timer = window.setTimeout(hold, HOLD_MS)
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent) => {
      const { x, y } = press.current
      if (Math.hypot(clientX - x, clientY - y) > SLIP) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    // Android sends this for a long press too, sometimes before our own clock runs out.
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      hold()
    },
    onClickCapture: (event: MouseEvent) => {
      // A key press has no `detail`, and always counts.
      if (press.current.held && event.detail > 0) event.stopPropagation()
      press.current.held = false
    },
  }
}
