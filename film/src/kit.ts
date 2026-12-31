/** What both films are made of. A frame depends on its time alone: no clock, no chance, nothing that remembers. */
import gsap from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { ICONS, type IconName } from './icons'

gsap.registerPlugin(CustomEase)
/** The app's own two curves, and two for the camera. */
CustomEase.create('out', '0.2,0.8,0.2,1')
CustomEase.create('pop', '0.3,1.5,0.5,1')
CustomEase.create('glide', '0.65,0,0.15,1')
CustomEase.create('swoop', '0.8,0,0.1,1')
gsap.defaults({ ease: 'out', duration: 0.6 })

export type Area =
  | 'health'
  | 'education'
  | 'career'
  | 'business'
  | 'financial'
  | 'relationships'
  | 'spiritual'
  | 'mental'
  | 'personal'
  | 'others'

/** Pentatonic, so that any two sound well together. Each colour has a note of its own. */
export const NOTE: Record<Area, number> = {
  spiritual: 57,
  personal: 60,
  career: 62,
  business: 55,
  relationships: 64,
  financial: 67,
  health: 69,
  mental: 72,
  education: 74,
  others: 60,
}

export type Sound = 'pop' | 'tap' | 'whoosh' | 'thud' | 'tick' | 'rise' | 'sweep' | 'type' | 'shine'
export interface Cue {
  at: number
  sound: Sound
  note?: number
  gain?: number
  /** From -1, left, to 1, right. */
  pan?: number
  /** For sounds that last. */
  long?: number
}

export interface Film {
  tl: gsap.core.Timeline
  stage: HTMLElement
  W: number
  H: number
  tall: boolean
  /** One value for the wide film and one for the tall one. */
  pick: <T>(wide: T, tall: T) => T
  cues: Cue[]
  cue: (at: number, sound: Sound, more?: Omit<Cue, 'at' | 'sound'>) => void
  /** Called for every frame, for what isn't in the timeline: the 3D blocks. */
  onFrame: ((time: number) => void)[]
}

export type Look = Partial<Omit<CSSStyleDeclaration, 'x' | 'y' | 'r'>>
export type Size = { x?: number; y?: number; w?: number; h?: number; r?: number }

const px = (n: number) => `${n}px`

export function el(
  parent: Element,
  cls = '',
  { x, y, w, h, r, ...look }: Size & Look = {},
  tag = 'div',
): HTMLElement {
  const node = document.createElement(tag)
  node.className = cls
  const { style } = node
  if (x !== undefined) style.left = px(x)
  if (y !== undefined) style.top = px(y)
  if (w !== undefined) style.width = px(w)
  if (h !== undefined) style.height = px(h)
  if (r !== undefined) style.borderRadius = px(r)
  Object.assign(style, look)
  parent.append(node)
  return node
}

/** Each word can move by itself. A `|` starts a new line. */
export function words(
  parent: Element,
  text: string,
  size: number,
  { x = 0, y = 0, w, align = 'left', ...look }: Size & Look & { align?: string } = {},
): { box: HTMLElement; all: HTMLElement[] } {
  const box = el(parent, 'words', { x, y, w, fontSize: px(size), textAlign: align, ...look })
  if (w === undefined) box.style.whiteSpace = 'nowrap'
  const all: HTMLElement[] = []
  for (const [n, line] of text.split('|').entries()) {
    if (n > 0) box.append(document.createElement('br'))
    for (const [i, word] of line.trim().split(' ').entries()) {
      if (i > 0) box.append(' ')
      const outer = document.createElement('span')
      outer.className = 'w'
      const inner = document.createElement('b')
      inner.textContent = word
      outer.append(inner)
      box.append(outer)
      all.push(inner)
    }
  }
  return { box, all }
}

export function icon(
  parent: Element,
  name: IconName,
  size: number,
  at: Size & Look = {},
): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', 'icon')
  svg.innerHTML = ICONS[name]
    .map(
      ([tag, attributes]) =>
        `<${tag} ${Object.entries(attributes)
          .map(([key, value]) => `${key}="${value}"`)
          .join(' ')}/>`,
    )
    .join('')
  const { x, y, w: _w, h: _h, r: _r, ...look } = at
  Object.assign(svg.style, { width: px(size), height: px(size), ...look })
  if (x !== undefined) svg.style.left = px(x)
  if (y !== undefined) svg.style.top = px(y)
  parent.append(svg)
  return svg
}

export interface Tile {
  box: HTMLElement
  solid: HTMLElement
  on: HTMLElement
  tick: SVGElement
  area: Area
  size: number
  mid: [number, number]
}

/** A tile as in the app: pale, and full of colour once it is done. */
export function tile(
  parent: Element,
  area: Area,
  { x = 0, y = 0, w, h }: Required<Size> | (Size & { w: number; h: number }),
  { name = '', time = '', glyph }: { name?: string; time?: string; glyph?: IconName } = {},
): Tile {
  const size = Math.min(w, h)
  const box = el(parent, 'tile', { x, y, w, h, r: size * 0.14 })
  box.dataset.area = area
  const pad = size * 0.1
  const face = (layer: HTMLElement) => {
    if (glyph) icon(layer, glyph, size * 0.13, { x: pad, y: pad })
    if (time) {
      const { box: label } = words(layer, time, size * 0.09, { x: pad * 2.6, y: pad * 1.15 })
      label.style.letterSpacing = '-0.01em'
    }
    if (name)
      words(layer, name, size * 0.125, {
        x: pad,
        w: w - pad * 2,
        lineHeight: '1.08',
        bottom: px(pad),
        top: 'auto',
        letterSpacing: '-0.02em',
      })
  }
  const off = el(box, '', { inset: '0' })
  face(off)
  const solid = el(box, 'solid')
  const on = el(box, 'on')
  face(on)
  const ring = size * 0.14
  el(off, '', {
    w: ring,
    h: ring,
    r: ring,
    right: px(pad),
    y: pad,
    border: `${Math.max(2, size * 0.011)}px solid currentColor`,
  })
  const tick = icon(on, 'check', size * 0.17, { y: pad * 0.85, right: px(pad * 0.85) })
  tick.style.left = 'auto'
  tick.style.strokeWidth = '2.6'
  return { box, solid, on, tick, area, size, mid: [x + w / 2, y + h / 2] }
}

export function phone(parent: Element, { x, y, w }: { x: number; y: number; w: number }) {
  const edge = w * 0.028
  const h = ((w - edge * 2) * 844) / 390 + edge * 2
  const box = el(parent, 'phone', { x, y, w, h, r: w * 0.135 })
  const glass = el(box, 'glass', {
    x: edge,
    y: edge,
    w: w - edge * 2,
    h: h - edge * 2,
    r: w * 0.11,
  })
  return { box, glass, h, edge, scale: (w - edge * 2) / 390 }
}

export function makeFilm(stage: HTMLElement, W: number, H: number, duration: number): Film {
  Object.assign(stage.style, { width: px(W), height: px(H) })
  const cues: Cue[] = []
  const tall = H > W
  const tl = gsap.timeline({ paused: true })
  tl.set({}, {}, duration)
  return {
    ...{ tl, stage, W, H, tall, cues, onFrame: [] },
    pick: (wide, narrow) => (tall ? narrow : wide),
    cue: (at, sound, more) => cues.push({ at, sound, ...more }),
  }
}

/** A part of the film. It is only there from `from` to `to`, so that hidden parts cost nothing. */
export function scene({ tl, stage }: Film, from: number, to: number, look: Look = {}): HTMLElement {
  const box = el(stage, 'scene', look)
  tl.set(box, { visibility: 'visible' }, from)
  tl.set(box, { visibility: 'hidden' }, to)
  return box
}

/** Words come up out of their line, each at its own time when `at` is a list. */
export function rise(
  { tl }: Film,
  all: Element[],
  at: number | number[],
  { each = 0.05, duration = 0.65 } = {},
) {
  for (const [i, word] of all.entries()) {
    const start = Array.isArray(at) ? (at[i] ?? at.at(-1) ?? 0) : at + i * each
    tl.fromTo(word, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none' }, start - 0.07)
    tl.fromTo(
      word,
      { yPercent: 118, rotate: 5 },
      { yPercent: 0, rotate: 0, duration, transformOrigin: '0% 100%' },
      start - 0.08,
    )
  }
}
/** And out again, upwards. */
export function leave({ tl }: Film, all: Element[], at: number, { each = 0.02, up = true } = {}) {
  tl.to(all, { yPercent: up ? -118 : 118, duration: 0.38, ease: 'power3.in', stagger: each }, at)
  tl.to(all, { opacity: 0, duration: 0.01, ease: 'none', stagger: each }, at + 0.37)
}

export function fill(film: Film, { solid, on, tick, box, area }: Tile, at: number, quiet = false) {
  const { tl } = film
  tl.to([solid, on], { opacity: 1, duration: 0.18, ease: 'none' }, at)
  tl.fromTo(tick, { scale: 0.3 }, { scale: 1, duration: 0.42, ease: 'pop' }, at)
  tl.fromTo(
    box,
    { scale: 1 },
    { scale: 0.955, duration: 0.09, ease: 'power2.out', immediateRender: false },
    at - 0.07,
  )
  tl.to(box, { scale: 1, duration: 0.42, ease: 'pop' }, at + 0.02)
  if (!quiet) film.cue(at, 'pop', { note: NOTE[area] })
}

/** A finger: it comes, presses and goes. */
export function tap(film: Film, parent: Element, x: number, y: number, at: number, size = 90) {
  const dot = el(parent, 'tap', { x: x - size / 2, y: y - size / 2, w: size, h: size })
  film.tl
    .fromTo(dot, { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2 }, at - 0.22)
    .to(dot, { scale: 0.8, duration: 0.08, ease: 'none' }, at - 0.03)
    .to(dot, { scale: 1.9, opacity: 0, duration: 0.4 }, at + 0.06)
  film.cue(at, 'tap')
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
/** How far `t` is from `a` to `b`, slow at both ends. */
export function between(t: number, a: number, b: number): number {
  const x = clamp((t - a) / (b - a))
  return x * x * x * (x * (x * 6 - 15) + 10)
}
/** The same number from 0 to 1 each time, for this `i`. */
export function chance(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** A little life for what would stand still: it drifts for as long as it is there. */
export const drift = (
  { tl }: Film,
  target: Element,
  at: number,
  long: number,
  { y = -18, scale = 1.02 } = {},
) =>
  tl.fromTo(
    target,
    { y: 0, scale: 1 },
    { y, scale, duration: long, ease: 'none', immediateRender: false },
    at,
  )

/** The next picture opens out of a tile at `from` and fills everything. */
export function door(
  film: Film,
  area: Area | null,
  at: number,
  until: number,
  [x, y]: [number, number],
  size = 200,
): HTMLElement {
  const { tl, W, H, cue } = film
  const box = scene(film, at, until, { background: area ? 'var(--area)' : 'var(--bg)' })
  if (area) {
    box.dataset.area = area
    box.style.color = 'var(--on-area)'
  }
  const s = size / 2
  // Written out for both movements: a browser shortens a place in the middle, and then the numbers no longer match.
  const tile = `inset(${y - s}px ${W - x - s}px ${H - y - s}px ${x - s}px round ${size * 0.14}px)`
  tl.fromTo(
    box,
    { clipPath: `inset(${y}px ${W - x}px ${H - y}px ${x}px round ${size * 0.14}px)` },
    {
      clipPath: tile,
      ...{ duration: 0.14, ease: 'power2.out' },
    },
    at,
  )
  tl.fromTo(
    box,
    { clipPath: tile },
    {
      clipPath: 'inset(0px 0px 0px 0px round 0px)',
      ...{ duration: 0.42, ease: 'swoop', immediateRender: false },
    },
    at + 0.1,
  )
  cue(at, 'whoosh', { long: 0.45, gain: 0.55, pan: (x / W - 0.5) * 1.2 })
  return box
}
