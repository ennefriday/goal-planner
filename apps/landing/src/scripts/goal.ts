import { FIRST_GOAL, planFor } from '../lib/goals'
import { all, byId, choose, pressed } from './dom'

let goal = FIRST_GOAL
const listeners: (() => void)[] = []

export const goalNow = () => goal
export const onGoal = (listener: () => void) => listeners.push(listener)

/** The sentence at the top. What the visitor writes there travels through the page. */
export function startGoal() {
  const input = byId<HTMLInputElement>('wish')
  const picks = byId('picks')
  const change = () => {
    goal = input.value.trim() || FIRST_GOAL
    byId('one').dataset.area = planFor(goal).area
    const written = input.value.trim().toLowerCase()
    choose(all('button', picks), (button) => button.textContent === written)
    for (const listener of listeners) listener()
  }
  input.addEventListener('input', change)
  picks.addEventListener('click', (event) => {
    const button = pressed(event)
    if (!button) return
    input.value = button.textContent ?? ''
    change()
  })
  // A browser may bring back what was written before.
  if (input.value) change()
}
