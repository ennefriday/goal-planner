import { useEffect, useEffectEvent } from 'react'

/* The phone's back button closes the top sheet. Each open sheet adds one history entry with the
   same address, marked with how many sheets are open. Going back lands on a lower number, which
   tells us to close one. Closing a sheet any other way steps back over its entry. */

const KEY = 'goalwrenSheets'
type Layer = { close: () => void }

const layers: Layer[] = []
let listening = false
let planned = false
/** We asked the browser to go back, and it hasn't happened yet. */
let moving = false
let address = ''

const depth = (): number => history.state?.[KEY] ?? 0

/** Makes the number of history entries match the number of open sheets. */
function sync() {
  planned = false
  if (moving) return
  const extra = depth() - layers.length
  address = location.href
  if (extra > 0) {
    moving = true
    history.go(-extra)
  }
  for (let next = depth() + 1; next <= layers.length; next++) {
    // Called on the prototype because the router patches history.pushState, and it would reload the
    // screen behind the sheet.
    History.prototype.pushState.call(history, { ...history.state, [KEY]: next }, '')
  }
}

/** Waits a moment, so that a sheet swapped for another, or a link inside a sheet, settles first. */
function plan() {
  if (planned) return
  planned = true
  setTimeout(sync)
}

function onPop(event: PopStateEvent) {
  // The address is the same, so the router has nothing to do.
  const ours = (moving || layers.length > depth()) && location.href === address
  if (ours) event.stopImmediatePropagation()
  if (moving) moving = false
  else for (const layer of layers.slice(depth()).reverse()) layer.close()
  plan()
}

/** Lets the phone's back button do `onClose` while `open`. For sheets, and for steps that share one address. */
export function useBackToClose(open: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    if (!open) return
    if (!listening) {
      listening = true
      addEventListener('popstate', onPop, { capture: true })
    }
    const layer = { close: () => close() }
    layers.push(layer)
    plan()
    return () => {
      layers.splice(layers.indexOf(layer), 1)
      plan()
    }
  }, [open])
}
