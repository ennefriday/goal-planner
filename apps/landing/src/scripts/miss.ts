import { FIRST_MISS, heightOf, labelOf, sums, thirtyDays } from '../lib/thirty-days'
import { all, byId, pressed } from './dom'

/** Any of the thirty days can be missed, or done after all. */
export function startMiss() {
  const bars = all('button', byId('bars'))
  const numbers = all('dd', byId('sum'))
  const missed = new Set([FIRST_MISS])
  byId('bars').addEventListener('click', (event) => {
    const day = bars.indexOf(pressed(event) as HTMLElement) + 1
    if (!day) return
    if (!missed.delete(day)) missed.add(day)
    const days = thirtyDays(missed)
    for (const [i, bar] of bars.entries()) {
      const gone = missed.has(i + 1)
      bar.style.setProperty('--h', String(heightOf(days.streaks[i] ?? 0)))
      bar.setAttribute('aria-pressed', String(gone))
      bar.dataset.run = labelOf(days, i)
    }
    for (const [i, [number]] of sums(days).entries()) {
      const place = numbers[i]
      if (place) place.textContent = String(number)
    }
  })
}
