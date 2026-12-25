import { all, byId } from './dom'

/** The journal: a tile lies on every word until it is unlocked. */
export function startJournal() {
  const button = byId('lock')
  const entry = byId('entry')
  for (const [i, word] of all('span', entry).entries()) word.style.setProperty('--i', String(i))
  button.addEventListener('click', () => {
    const open = entry.classList.toggle('open')
    entry.setAttribute('aria-hidden', String(!open))
    button.textContent = open ? 'Lock it again' : 'Unlock this entry'
  })
}

/** The computer: its search opens over the day. */
export function startSearch() {
  const button = byId('find')
  const label = button.querySelector('span')
  button.addEventListener('click', () => {
    const open = byId('window').classList.toggle('find')
    if (label) label.textContent = open ? 'Close it' : 'Try the search'
  })
}
