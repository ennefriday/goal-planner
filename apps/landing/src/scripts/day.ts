import { MOMENTS, SCREENS } from '../lib/day'
import { all, byId } from './dom'
import { onScroll, progressOf } from './scroll'

/** A day passes as the page scrolls. */
export function startDay() {
  const section = byId('day')
  const screens = all('picture', byId('screens'))
  const digits = all('i', byId('clock'))
  const words = all('li', byId('say'))
  const ring = byId('ring')
  const [title, text] = [ring.querySelector('b'), ring.querySelector('q')]
  let shown = -1
  onScroll(() => {
    const { at } = progressOf(section)
    const next = Math.min(MOMENTS.length - 1, Math.floor(at * MOMENTS.length))
    const moment = MOMENTS[next]
    if (next === shown || !moment) return
    shown = next
    // Every picture up to this one stays, so a new tile fades in over the old and nothing blinks.
    const last = SCREENS.indexOf(moment.screen)
    for (const [i, screen] of screens.entries()) screen.classList.toggle('on', i <= last)
    for (const [i, digit] of digits.entries())
      digit.style.transform = `translateY(-${moment.time[i]}em)`
    byId('clock').dataset.area = moment.area
    for (const [i, line] of words.entries()) line.classList.toggle('on', i === moment.says)
    ring.classList.toggle('on', !!moment.ring)
    if (moment.ring && title && text) [title.textContent, text.textContent] = moment.ring
  })
}
