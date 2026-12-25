import { type Device, guessDevice } from '../lib/devices'
import { all, byId, choose, pressed } from './dom'

/** Shows how to get the app on the visitor's device. They can choose another one here or in the footer. */
export function startGet() {
  const buttons = all<HTMLButtonElement>('button', byId('device'))
  const ways = all('[data-device]', byId('ways'))
  const show = (device: string | undefined) => {
    choose(buttons, (button) => button.dataset.for === device)
    for (const way of ways) way.classList.toggle('on', way.dataset.device === device)
  }
  byId('device').addEventListener('click', (event) => {
    const button = pressed(event)
    if (button) show(button.dataset.for)
  })
  for (const link of all('a[data-for]'))
    link.addEventListener('click', () => show(link.dataset.for))
  const device: Device = guessDevice(navigator.userAgent, navigator.maxTouchPoints)
  show(device)
}
