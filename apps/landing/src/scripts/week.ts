import { byId } from './dom'

/** Monday is 0. */
export const weekday = (new Date().getDay() + 6) % 7

/** 365 days from today hold today's weekday once more than the others. */
export function startWeek() {
  const name = new Date().toLocaleDateString('en', { weekday: 'long' })
  byId('there').textContent = `There’s ${name}.`
  byId('count').textContent = `The next 365 days have 53 ${name}s. The first one is today.`
  byId('names').children[weekday]?.classList.add('now')
}
