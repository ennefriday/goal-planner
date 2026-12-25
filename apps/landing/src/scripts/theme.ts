import { all, byId, choose, pressed } from './dom'

const root = document.documentElement
const device = matchMedia('(prefers-color-scheme: dark)')
const listeners: (() => void)[] = []

export const isNight = () => root.dataset.theme === 'dark'
export const onTheme = (listener: () => void) => listeners.push(listener)

/** Also in `first-paint.js`, which does the same before the page is first drawn. */
const KEY = 'theme'
const kept = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function keep(choice: string) {
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Without storage it lasts until the page is closed.
  }
}

/** In the page, the pictures follow the device. From here on they follow the switch. */
export function dressPictures() {
  for (const source of all<HTMLSourceElement>('source[data-night]'))
    source.media = isNight() ? source.dataset.night || 'all' : 'not all'
}

function apply(choice: string) {
  const night = choice === 'system' ? device.matches : choice === 'dark'
  root.dataset.theme = night ? 'dark' : 'light'
  dressPictures()
  for (const listener of listeners) listener()
}

export function startTheme() {
  const group = byId('theme')
  let choice = kept() ?? 'system'
  const show = (next: string) => {
    choice = next
    choose(group.querySelectorAll('button'), (button) => button.value === choice)
    apply(choice)
  }
  group.addEventListener('click', (event) => {
    const button = pressed(event)
    if (!button) return
    keep(button.value)
    show(button.value)
  })
  device.addEventListener('change', () => choice === 'system' && apply(choice))
  show(choice === 'light' || choice === 'dark' ? choice : 'system')
}
