import { all, byId } from './dom'
import { scrolled } from './scroll'
import { dressPictures } from './theme'

const root = document.documentElement

/** How far down the words of a scene reach, in pixels from the top of the screen. */
export function endOf(id: 'ask' | 'week' | 'near' | 'far'): number {
  const words = byId(id)
  const last = words.querySelector('.in')?.lastElementChild
  return (last?.getBoundingClientRect().bottom ?? 0) - words.getBoundingClientRect().top
}

/** Three scenes hold still while the page scrolls. With large letters or on a low screen, their words don't fit. */
function fits(): boolean {
  if (innerHeight < 480 || endOf('ask') > innerHeight) return false
  if (Math.max(endOf('week'), endOf('near'), endOf('far')) > innerHeight * 0.6) return false
  const phone = byId('day').querySelector('.phone')?.getBoundingClientRect()
  return !all('li', byId('say')).some((words) => {
    const box = words.getBoundingClientRect()
    return phone && box.left < phone.right && box.right > phone.left && box.top < phone.bottom - 4
  })
}

/** Scenes that hold still, or everything one after the other as without a script. */
export const isHeld = () => !root.classList.contains('large') && !root.classList.contains('flat')

/** In the place of the blocks: photographs of them, which until now nobody fetched. */
export function showStills() {
  for (const still of all('noscript.still')) still.outerHTML = still.textContent ?? ''
  dressPictures()
}

/** Tries it out in the page itself. The browser draws nothing in between. */
export function makeRoom() {
  root.classList.remove('large')
  if (!fits()) {
    root.classList.add('large')
    showStills()
  }
  scrolled()
}

/** On a phone the height changes as the address bar goes. That is no reason to start again. */
export function onResize(listener: () => void) {
  let width = innerWidth
  addEventListener('resize', () => {
    if (innerWidth === width && innerWidth <= 860) return
    width = innerWidth
    listener()
  })
}
