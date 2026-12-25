import { clamp, ease } from '../lib/ease'
import { planFor } from '../lib/goals'
import { DAYS, type Hue, MISSED } from '../lib/year'
import type { Blocks } from './blocks/blocks'
import { all, byId, calm } from './dom'
import { goalNow, onGoal } from './goal'
import { onScroll, progressOf } from './scroll'
import { dressPictures, isNight, onTheme } from './theme'
import { weekday } from './week'

/** So many days of the opening are done. The button fills in the rest. */
const START = 226
let front = START
const inField = (day: number) => day < front

let blocks: Blocks | null = null

/** The words at the top and at the end take turns, also before there are any blocks. */
export function startWords() {
  const one = byId('one')
  const year = byId('year')
  const show = (id: string, on: boolean) => byId(id).classList.toggle('on', on)
  onScroll(() => {
    const week = weekOf(progressOf(one).at)
    show('ask', week <= 0.12)
    show('week', week >= 0.72)
    const { at } = progressOf(year)
    show('near', at <= 0.3)
    show('far', at >= 0.74)
  })
  // Someone who comes back to the sentence with the keyboard sees it again.
  byId('ask').addEventListener('focusin', () => {
    if (!byId('ask').classList.contains('on')) scrollTo({ top: 0, behavior: 'instant' })
  })
  byId('ask')
    .querySelector('form')
    ?.addEventListener('submit', async (event) => {
      event.preventDefault()
      byId('wish').blur()
      if (blocks) await fillYear()
      const top = (one.offsetHeight - innerHeight) * 0.8
      if (blocks) scrollTo({ top, behavior: calm ? 'auto' : 'smooth' })
      else byId('week').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
    })
}

const weekOf = (at: number) => clamp((at - 0.12) / 0.55)

async function fillYear() {
  const from = performance.now()
  const run = (now: number) => {
    front = calm ? DAYS : START + (DAYS - START) * clamp((now - from) / 900)
    blocks?.set({})
    if (front < DAYS) requestAnimationFrame(run)
  }
  requestAnimationFrame(run)
  if (!calm) await new Promise((done) => setTimeout(done, 1500))
}

const areaNow = () => planFor(goalNow()).area as Hue

/** Where the words of the opening end. On an upright screen the blocks lie under them. */
function endOfWords(): number {
  const ask = byId('ask')
  const end = ask.querySelector('.acts')?.getBoundingClientRect().bottom ?? 0
  return end - ask.getBoundingClientRect().top
}

/** The name of each weekday goes under its tower. */
function placeNames(towers: [x: number, y: number][] | null) {
  const names = byId('names').children
  for (const [i, [x, y]] of (towers ?? []).entries()) {
    const name = names[i]
    if (name instanceof HTMLElement)
      name.style.transform = `translate(${x}px, ${y + 14}px) translateX(-50%)`
  }
}

async function makeBlocks(): Promise<Blocks | null> {
  const { createBlocks, readColours } = await import('./blocks/blocks')
  const made = await createBlocks(byId<HTMLCanvasElement>('sky'), {
    calm,
    small: innerWidth < 860,
    scene: {
      scene: 'field',
      week: 0,
      year: 0,
      filled: inField,
      area: areaNow(),
      today: weekday,
      colours: readColours(isNight()),
      night: isNight(),
      on: true,
      clear: endOfWords(),
    },
    onDraw: placeNames,
  })
  onTheme(() => made?.set({ night: isNight(), colours: readColours(isNight()) }))
  return made
}

/** In the place of the blocks: photographs of them, which until now nobody fetched. */
function showStills() {
  document.documentElement.classList.add('flat')
  for (const still of all('noscript.still')) still.outerHTML = still.textContent ?? ''
  dressPictures()
}

/** The blocks follow the page. */
export async function startBlocks() {
  // Without WebGL 2, or when the connection goes just now.
  blocks = await makeBlocks().catch(() => null)
  if (!blocks) return showStills()
  const drawn = blocks
  const [one, year, names] = [byId('one'), byId('year'), byId('names')]
  onScroll(() => {
    const opening = progressOf(one)
    const end = progressOf(year)
    if (end.seen) {
      const count = Math.min(DAYS, Math.round(120 + end.at * 330))
      const filled = (day: number) => day < count && !MISSED.has(day)
      names.style.opacity = '0'
      drawn.set({ on: true, scene: 'year', year: clamp(end.at / 0.78), filled })
    } else {
      const week = weekOf(opening.at)
      names.style.opacity = String(ease((week - 0.82) / 0.18))
      drawn.set({ on: opening.seen, scene: 'field', week, filled: inField })
    }
    // Back at the top, it can be filled again.
    if (opening.at === 0 && front >= DAYS) front = START
  })
  onGoal(() => drawn.set({ area: areaNow() }))
  let width = innerWidth
  addEventListener('resize', () => {
    // On a phone the height changes as the address bar goes. That is no reason to start again.
    if (innerWidth !== width || innerWidth > 860) {
      width = innerWidth
      drawn.resize()
    }
    drawn.set({ clear: endOfWords() })
  })
  if (!calm && matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (event) => drawn.point([event.clientX, event.clientY]), {
      passive: true,
    })
    document.documentElement.addEventListener('pointerleave', () => drawn.point(null))
  }
}
