import { byId, calm } from './dom'

/** The screens that slide sideways: by finger, with the two arrows, or with the arrow keys. */
export function startRail() {
  const rail = byId('rail')
  const back = byId<HTMLButtonElement>('rail-back')
  const ahead = byId<HTMLButtonElement>('rail-on')
  const move = (by: number) => {
    const [first, second] = rail.children as unknown as HTMLElement[]
    if (!first || !second) return
    const left = by * (second.offsetLeft - first.offsetLeft)
    rail.scrollBy({ left, behavior: calm ? 'auto' : 'smooth' })
  }
  const ends = () => {
    back.disabled = rail.scrollLeft < 8
    ahead.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8
  }
  back.addEventListener('click', () => move(-1))
  ahead.addEventListener('click', () => move(1))
  rail.addEventListener('keydown', (event) => {
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (!by) return
    event.preventDefault()
    move(by)
  })
  rail.addEventListener('scroll', ends, { passive: true })
  addEventListener('resize', ends)
  ends()
}
