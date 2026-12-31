import '../../apps/app/node_modules/@fontsource-variable/urbanist/index.css'
import '../../packages/ui/src/tokens.css'
import './film.css'
import type { Film } from './kit'
import { makeFilm } from './kit'

const search = new URLSearchParams(location.search)
const name = search.get('film') ?? 'launch'
const tall = search.get('shape') === 'tall'
const stage = document.querySelector<HTMLElement>('#stage')
if (!stage) throw new Error('No stage')

declare global {
  interface Window {
    film?: { duration: number; cues: Film['cues']; seek: (time: number) => void }
  }
}

type Made = { duration: number; build: (film: Film) => Promise<void> | void }
const films = import.meta.glob<Made>(['./films/*.ts', './guide/[0-9]*.ts'])
// `guide-04` is the fourth chapter of the long film.
const [, chapter] = /^guide-(\d\d)$/.exec(name) ?? []
const file = Object.keys(films).find((path) =>
  chapter ? path.startsWith(`./guide/${chapter}-`) : path === `./films/${name}.ts`,
)
const make = file && films[file]
if (!make) throw new Error(`No film ${name}`)
const { duration, build } = await make()
await document.fonts.load('700 40px "Urbanist Variable"')
const film = makeFilm(stage, tall ? 1080 : 1920, tall ? 1920 : 1080, duration)
await build(film)
await Promise.all([...document.images].map((image) => image.decode()))
const seek = (time: number) => {
  film.tl.seek(time, false)
  for (const draw of film.onFrame) draw(time)
}
// Once through, so that every start is known before the first frame.
seek(duration)
seek(0)
window.film = { duration, cues: film.cues.sort((a, b) => a.at - b.at), seek }

// For looking at it: space plays, the arrows step.
if (search.has('play')) {
  let time = Number(search.get('play') || 0)
  let last = performance.now()
  const step = (now: number) => {
    time += (now - last) / 1000
    last = now
    seek(time % duration)
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
