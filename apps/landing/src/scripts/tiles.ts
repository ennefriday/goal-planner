import { all } from './dom'

/** A word in tiles. It fills in from left to right when it is reached, and a finger or a mouse colours the rest. */
export function startTiles() {
  const box = document.querySelector<HTMLElement>('.tiles')
  if (!box) return
  const columns = Number(box.dataset.columns)
  for (const [i, tile] of all('i', box).entries()) {
    if (tile.className !== 'ink') continue
    const wait = (i % columns) * 26 + Math.floor(i / columns) * 30
    tile.style.setProperty('--wait', `${wait}ms`)
  }
  new IntersectionObserver(([entry]) => box.classList.toggle('reached', !!entry?.isIntersecting), {
    threshold: 0.35,
  }).observe(box)
  const colour = ({ clientX, clientY }: PointerEvent) => {
    const tile = document.elementFromPoint(clientX, clientY)
    if (tile?.parentElement !== box || tile.classList.contains('on')) return
    tile.classList.add('on')
    setTimeout(() => tile.classList.remove('on'), 500)
  }
  box.addEventListener('pointermove', colour)
  box.addEventListener('pointerdown', colour)
}
