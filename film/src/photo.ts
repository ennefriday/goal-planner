/** Photographs of the real app, taken by apps/app/e2e/film, and pieces cut out of them. */
import { el } from './kit'

type Box = [x: number, y: number, w: number, h: number]
interface Photo {
  w: number
  h: number
  scale: number
  at: Record<string, Box>
}
const photos = (await (await fetch('/footage/footage.json')).json()) as Record<string, Photo>

export function photo(name: string): Photo {
  const found = photos[name]
  if (!found) throw new Error(`No photograph "${name}"`)
  return found
}
/** Where something is on a photograph, in the app's own pixels. */
export function place(name: string, key: string): Box {
  const box = photo(name).at[key]
  if (!box)
    throw new Error(`"${key}" isn't on "${name}": ${Object.keys(photo(name).at).join(', ')}`)
  return box
}

/** A whole photograph, `w` wide. */
export function shot(parent: Element, name: string, { x = 0, y = 0, w = 390 } = {}): HTMLElement {
  const { w: from, h } = photo(name)
  const box = el(parent, 'shot', { x, y, w, h: (w / from) * h }, 'img') as HTMLImageElement
  box.src = `/footage/${name}.png`
  return box
}

/** A piece of a photograph. `box` is in the app's pixels, `scale` says how much larger it is shown. */
export function cut(
  parent: Element,
  name: string,
  box: string | Box,
  { x, y, scale = 1, r = 22 }: { x?: number; y?: number; scale?: number; r?: number } = {},
): HTMLElement {
  const [left, top, w, h] = typeof box === 'string' ? place(name, box) : box
  const whole = photo(name)
  const piece = el(parent, 'cut', {
    ...{ x: x ?? left * scale, y: y ?? top * scale, w: w * scale, h: h * scale, r: r * scale },
    overflow: 'hidden',
  })
  const image = el(piece, '', { x: -left * scale, y: -top * scale }, 'img') as HTMLImageElement
  image.src = `/footage/${name}.png`
  Object.assign(image.style, { width: `${whole.w * scale}px`, height: `${whole.h * scale}px` })
  return piece
}
