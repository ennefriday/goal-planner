import { planFor, type Step, stepsTo } from '../lib/goals'
import { all, byId, choose, pressed } from './dom'
import { goalNow, onGoal } from './goal'

function item({ kind, name }: Step, index: number, isNew: boolean): HTMLLIElement {
  const li = document.createElement('li')
  li.className = isNew ? 'new' : ''
  li.style.setProperty('--i', String(index))
  const words = document.createElement('div')
  const [label, title] = [document.createElement('span'), document.createElement('b')]
  label.textContent = kind
  // The visitor's own words, so only ever as text.
  title.textContent = name
  words.append(label, title)
  li.append(words)
  return li
}

export function startPlan() {
  const path = byId('path')
  const buttons = all('button', byId('amount'))
  let amount = buttons.length - 1
  const draw = (moves: boolean) => {
    // Read out only when someone changes the plan here, not with each letter at the top.
    path.setAttribute('aria-live', moves ? 'polite' : 'off')
    byId('plan').dataset.area = planFor(goalNow()).area
    path.replaceChildren(...stepsTo(goalNow(), amount).map((step, i) => item(step, i, moves)))
    choose(buttons, (button) => buttons.indexOf(button) === amount)
  }
  byId('amount').addEventListener('click', (event) => {
    const at = buttons.indexOf(pressed(event) as HTMLElement)
    if (at < 0) return
    amount = at
    draw(true)
  })
  onGoal(() => draw(false))
}
