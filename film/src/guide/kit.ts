/** What the chapters of the long film have in common. Times are counted from the start of each chapter. */

import type { IconName } from '../icons'
import {
  type Area,
  between,
  chance,
  clamp,
  door,
  el,
  type Film,
  phone as frame,
  icon,
  type Look,
  leave,
  NOTE,
  rise,
  type Size,
  scene,
  type Tile,
  tap as touch,
  words,
} from '../kit'
import { cut, photo, place, shot } from '../photo'

/** Every chapter, in order. A chapter is a tile that is filled in once it has been told. */
export const CHAPTERS: [title: string, area: Area][] = [
  ['One day', 'health'],
  ['Colour', 'education'],
  ['The welcome', 'mental'],
  ['Today', 'personal'],
  ['Habits', 'relationships'],
  ['Streaks', 'education'],
  ['Goals', 'career'],
  ['Plans and milestones', 'spiritual'],
  ['Tasks', 'financial'],
  ['How it all connects', 'health'],
  ['Routines', 'mental'],
  ['Check-in', 'education'],
  ['Journal', 'spiritual'],
  ['Calendar', 'relationships'],
  ['Progress', 'career'],
  ['Reminders', 'mental'],
  ['Search', 'personal'],
  ['Everywhere', 'financial'],
  ['Yours', 'spiritual'],
  ['One day, start to finish', 'health'],
]

/** How long the name of a chapter is shown before its first picture. */
export const INTRO = 2.5

/**
 * Opens a chapter: its colour, number and name. Then the colour shrinks to a small tile at the top left, where the name stays.
 * The row of twenty tiles at the top right says how far the film is. Gives the box for everything else, and at the end the
 * next chapter's colour comes out of `way`.
 */
export function chapter(
  film: Film,
  n: number,
  duration: number,
  way: [x: number, y: number] = [960, 540],
  /** When something comes before the opening: the moment and the place that the cover opens from. */
  first?: { at: number; from: [x: number, y: number]; size: number },
): HTMLElement {
  const { tl, W, H, cue, stage } = film
  const [title, area] = CHAPTERS[n - 1] ?? ['', 'health']
  const start = first?.at ?? 0
  const shown = start + INTRO
  const box = scene(film, first ? start + 0.6 : 0, duration + 1)

  const head = el(stage, '', { inset: '0', zIndex: '5' })
  const name = words(head, title, 34, { x: 150, y: 58, letterSpacing: '-0.02em' })
  rise(film, name.all, shown + 0.1, { each: 0.03 })
  const dots = el(head, '', {
    x: W - 72 - CHAPTERS.length * 24,
    y: 66,
    w: CHAPTERS.length * 24,
    h: 20,
  })
  for (const [i, [, hue]] of CHAPTERS.entries()) {
    const dot = el(dots, 'tile', { x: i * 24, y: 0, w: 18, h: 18, r: 5 })
    dot.dataset.area = hue
    const full = el(dot, 'solid')
    if (i < n - 1) full.style.opacity = '1'
    if (i === n - 1) {
      tl.to(full, { opacity: 1, duration: 0.2, ease: 'none' }, shown + 0.35)
      tl.fromTo(dot, { scale: 1.9 }, { scale: 1, duration: 0.5, ease: 'pop' }, shown + 0.35)
    }
  }
  tl.fromTo(dots, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, shown + 0.1)

  const cover = first ? door(film, area, start, duration + 1, first.from, first.size) : el(stage)
  Object.assign(cover.style, {
    ...{ inset: '0', background: 'var(--area)', color: 'var(--on-area)', zIndex: '6' },
  })
  head.classList.add('head')
  // It says where we are, and then leaves the picture to the chapter. The small number stays.
  tl.to(head, { y: -110, duration: 0.45, ease: 'power2.in' }, shown + 2.3)
  tl.set(head, { visibility: 'hidden' }, shown + 2.8)
  cover.dataset.area = area
  cover.classList.add('badge')
  const number = words(cover, `${n}`, 620, {
    ...{ x: 108, y: 200, fontWeight: '800', letterSpacing: '-0.07em' },
  })
  const long = title.length > 14
  const big = words(cover, title, long ? 150 : 210, {
    ...{ x: 120, y: long ? 820 : 780, fontWeight: '800', letterSpacing: '-0.055em' },
  })
  rise(film, number.all, start + 0.28, { duration: 0.8 })
  rise(film, big.all, start + 0.5, { each: 0.09, duration: 0.8 })
  cue(start + 0.3, 'thud', { gain: 0.6 })
  cue(start + 0.5, 'pop', { note: NOTE[area] })
  leave(film, [...number.all, ...big.all], shown - 0.42)
  tl.fromTo(
    cover,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
    {
      clipPath: `inset(52px ${W - 72 - 56}px ${H - 52 - 56}px 72px round 15px)`,
      ...{ duration: 0.62, ease: 'glide' },
    },
    shown - 0.12,
  )
  cue(shown - 0.12, 'whoosh', { long: 0.7, gain: 0.55 })
  const small = words(cover, `${n}`, 30, {
    x: 72,
    y: 65,
    w: 56,
    align: 'center',
    fontWeight: '800',
  })
  rise(film, small.all, shown + 0.36)

  const next = CHAPTERS[n]
  if (next) {
    // The next chapter begins with a full picture of its colour.
    const last = door(film, next[1], duration - 0.6, duration + 1, way)
    last.style.zIndex = '9'
  }
  return box
}

/** Long enough to read it twice. */
export const timeFor = (text: string) => Math.max(1.5, 0.7 + text.split(/[\s|]+/).length * 0.36)

export type Say = Look & {
  x?: number
  y?: number
  w?: number
  size?: number
  align?: string
  /** When it goes again. By itself: once it can have been read twice. `null`: it stays. */
  until?: number | null
}
/** Words that come, stay long enough, and go. Gives the moment at which they are gone. */
export function say(
  film: Film,
  parent: Element,
  text: string,
  at: number,
  { size = 96, until, ...look }: Say = {},
): number {
  const { all } = words(parent, text, size, {
    ...{ x: 120, y: 420, lineHeight: '1.04' },
    ...(size >= 60 && { fontWeight: '800', letterSpacing: '-0.05em' }),
    ...(size < 60 && { letterSpacing: '-0.02em', lineHeight: '1.3' }),
    ...look,
  })
  rise(film, all, at, { each: Math.min(0.07, 0.5 / all.length) })
  if (until === null) return Number.POSITIVE_INFINITY
  const end = until ?? at + timeFor(text)
  leave(film, all, end - 0.52, { each: Math.min(0.02, 0.12 / all.length) })
  return end
}

type Spot = string | [x: number, y: number, w: number, h: number]
type How = 'fade' | 'push' | 'back' | 'up' | 'sheet' | 'cut'

export interface Screen {
  box: HTMLElement
  glass: HTMLElement
  /** How much larger than in the app everything is. */
  scale: number
  /**
   * Another photograph comes: `push` from the right, `back` from the left, `up` from below. With `sheet` only its sheet
   * comes from below, and the page behind it darkens.
   */
  show: (name: string, at: number, how?: How) => void
  /** Down (or up) to `y`, in the app's pixels. */
  scroll: (y: number, at: number, long?: number) => void
  /** A finger on something of the photograph that is there at that moment. */
  tap: (spot: Spot, at: number) => void
  /** Only these pieces change to how they are on another photograph. With a pop when `area` is given. */
  change: (after: string, spots: Spot[], at: number, area?: Area) => void
  /** Text of another photograph is written, from left to right, with a cursor. */
  write: (after: string, spot: Spot, at: number, long: number) => void
  /** A piece leaves the screen for good and flies to `x`, `y` in the film, where it is `by` times as large as in the app. */
  take: (parent: Element, spot: Spot, at: number, to: Take) => HTMLElement
  /** Lifts a piece out of the screen, nearer to the eye, and puts it back. */
  lift: (spot: Spot, at: number, until: number, more?: Lift) => HTMLElement
  /**
   * The camera goes closer to a place on the screen, and back with `null`. `to` is where that place is then in the film, so
   * that words still have room: [1330, 560] is the middle of the right side.
   */
  near: (spot: Spot | null, at: number, more?: Near) => void
  /** The whole phone or window goes somewhere else: `x` and `y` are its new corner, `turn` in degrees. */
  move: (
    at: number,
    to: { x?: number; y?: number; zoom?: number; turn?: number; long?: number },
  ) => void
  /** Where a spot is in the film, in pixels, before any cameras. */
  where: (spot: Spot, at: number) => [x: number, y: number, w: number, h: number]
  /** Where a spot is seen at that moment, after `near` and `move` have come to rest. For a phone that isn't turned. */
  seen: (spot: Spot, at: number) => [x: number, y: number, w: number, h: number]
}
export interface Near {
  zoom?: number
  long?: number
  to?: [x: number, y: number]
  /** In degrees. Straight by itself, also after a `move` that turned it. */
  turn?: number
}
export interface Take {
  x: number
  y: number
  by: number
  long?: number
  r?: number
  from?: string
  /** For a piece that is white on white. */
  shadow?: boolean
}
export interface Lift {
  by?: number
  dx?: number
  dy?: number
  r?: number
  from?: string
}

/** The name of the chapter and the row of tiles step back, or come again. On a dark ground in another colour. */
export function heading(
  { tl, stage }: Film,
  opacity: number,
  at: number,
  color: string | null = null,
) {
  const head = stage.querySelector('.head')
  if (!head) return
  tl.to(head, { opacity, duration: 0.3, ease: 'none' }, at)
  if (color) tl.to(head, { color, duration: 0.3, ease: 'none' }, at)
}

/** The name of the chapter and the row of tiles step back (0) while something large passes there, and come again (1). */
export function head({ stage, tl }: Film, opacity: number, at: number) {
  const line = stage.querySelector('.head')
  if (line) tl.to(line, { opacity, duration: 0.3, ease: 'none' }, at)
}

/** So does the small tile with the number, for pictures that need all the room. */
export function badge({ stage, tl }: Film, opacity: number, at: number) {
  const tile = stage.querySelector('.badge')
  if (tile) tl.to(tile, { opacity, duration: 0.3, ease: 'none' }, at)
}

function direct(
  film: Film,
  box: HTMLElement,
  glass: HTMLElement,
  wide: number,
  origin: [x: number, y: number],
): Screen {
  const { tl, cue } = film
  const scale = glass.offsetWidth / wide
  const seen = glass.offsetHeight / scale
  const layers: { name: string; page: HTMLElement; at: number }[] = []
  const scrolls: { at: number; y: number; page: HTMLElement }[] = []
  /** What is written over the picture steps back while the camera is close. */
  const header = (opacity: number, at: number) => heading(film, opacity, at)
  const edge = (box.offsetWidth - glass.offsetWidth) / 2
  const lid = box.offsetHeight - glass.offsetHeight - edge
  /** Where the camera is from which moment on, for what leaves the screen. */
  const cameras = [{ at: Number.NEGATIVE_INFINITY, x: 0, y: 0, zoom: 1 }]
  const layerAt = (at: number) => {
    const layer = layers.filter((one) => one.at <= at + 0.001).at(-1)
    if (!layer) throw new Error(`Nothing is on the screen at ${at}`)
    return layer
  }
  const scrolled = (at: number) =>
    scrolls.filter((one) => one.at <= at && one.page === layerAt(at).page).at(-1)?.y ?? 0
  const boxOf = (spot: Spot, at: number, name = layerAt(at).name) =>
    typeof spot === 'string' ? place(name, spot) : spot

  return {
    ...{ box, glass, scale },
    show(name, start, way = 'fade') {
      const sheet = way === 'up' ? photo(name).at.sheet : undefined
      if (sheet) {
        const dark = el(glass, '', { inset: '0', background: 'rgb(23 22 31 / 0.5)' })
        tl.fromTo(dark, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'none' }, start)
        const rising = cut(glass, name, sheet, { scale, r: 0 })
        rising.style.borderRadius = `${28 * scale}px ${28 * scale}px 0 0`
        tl.fromTo(rising, { y: (seen - sheet[1]) * scale }, { y: 0, duration: 0.45 }, start)
        tl.to([dark, rising], { opacity: 0, duration: 0.01 }, start + 0.5)
        cue(start, 'sweep', { long: 0.35, gain: 0.45 })
      }
      const [at, how] = sheet ? [start + 0.45, 'cut' as How] : [start, way]
      const holder = el(glass, '', { inset: '0', overflow: 'hidden', background: 'var(--bg)' })
      const page = el(holder, '', { inset: '0' })
      if (how === 'sheet') {
        const [, top, , high] = place(name, 'sheet')
        shot(page, name, { w: wide * scale })
        const cover = el(holder, '', { ...{ x: 0, y: top * scale, w: wide * scale } })
        cover.style.height = `${high * scale}px`
        const before = layers.at(-1)
        if (before)
          shot(el(cover, '', { inset: '0', overflow: 'hidden' }), before.name, {
            w: wide * scale,
            y: -top * scale,
          })
        el(cover, '', { inset: '0', background: '#17161f', opacity: '0.5' })
        const sheet = cut(holder, name, [0, top, wide, high], { scale, r: 0 })
        sheet.style.borderRadius = `${24 * scale}px ${24 * scale}px 0 0`
        tl.fromTo(holder, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, at)
        tl.fromTo(sheet, { yPercent: 100 }, { yPercent: 0, duration: 0.5 }, at + 0.04)
        tl.set(cover, { opacity: 0 }, at + 0.6)
        cue(at, 'sweep', { long: 0.35, gain: 0.45 })
        layers.push({ name, page, at })
        layers.sort((a, b) => a.at - b.at)
        return
      }
      shot(page, name, { w: wide * scale })
      const { h, at: things } = photo(name)
      const bar = things.sheet ? undefined : things['tab:Today']
      // The bar with the tabs doesn't scroll. A sheet lies over it.
      if (wide === 390 && bar && h > seen + 1)
        cut(holder, name, [0, bar[1], 390, bar[3]], { y: (seen - bar[3]) * scale, scale, r: 0 })
      const moves = {
        fade: { opacity: 0 },
        sheet: {},
        push: { xPercent: 100 },
        back: { xPercent: -100 },
        up: { yPercent: 100 },
        cut: { opacity: 0 },
      }[how]
      const long = how === 'cut' ? 0.01 : how === 'fade' ? 0.24 : 0.5
      if (layers.length > 0 || at > 0)
        tl.fromTo(
          holder,
          moves,
          {
            ...{ opacity: 1, xPercent: 0, yPercent: 0, duration: long },
            ease: how === 'fade' ? 'none' : 'out',
          },
          at,
        )
      if (how === 'push' || how === 'back' || how === 'up')
        cue(at, 'sweep', { long: 0.35, gain: 0.45 })
      layers.push({ name, page, at: start })
      layers.sort((a, b) => a.at - b.at)
    },
    scroll(y, at, long = 0.9) {
      const { page } = layerAt(at)
      tl.to(page, { y: -y * scale, duration: long, ease: 'glide' }, at)
      scrolls.push({ at: at + long * 0.6, y, page })
      cue(at, 'sweep', { long: long * 0.8, gain: 0.3 })
    },
    tap(spot, at) {
      const [x, y, w, h] = boxOf(spot, at)
      touch(
        film,
        glass,
        (x + w / 2) * scale,
        (y + h / 2 - scrolled(at)) * scale,
        at,
        54 * Math.min(scale, 2),
      )
    },
    change(after, spots, at, area) {
      const { page } = layerAt(at)
      for (const spot of spots) {
        const piece = cut(page, after, boxOf(spot, at, after), { scale, r: area ? 22 : 0 })
        tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, at)
        if (area && typeof spot === 'string')
          tl.fromTo(piece, { scale: 0.94 }, { scale: 1, duration: 0.45, ease: 'pop' }, at)
      }
      if (area) cue(at + 0.02, 'pop', { note: NOTE[area] })
    },
    write(after, spot, at, long) {
      const { page } = layerAt(at)
      const [x, y, w, h] = boxOf(spot, at, after)
      const plate = el(page, '', {
        // On a phone the whole line, so that nothing of an empty field's own words is left.
        ...{ x: x * scale, y: y * scale, w: (wide === 390 ? wide - 16 - x : w) * scale },
        ...{ h: h * scale, background: 'var(--bg)', opacity: '0' },
      })
      const text = cut(plate, after, [x, y, w, h], { x: 0, y: 0, scale, r: 0 })
      const cursor = el(plate, '', {
        ...{ x: 0, y: 0, w: 2 * scale, h: h * scale, r: scale, background: 'var(--ink)' },
      })
      const ease = `steps(${Math.max(4, Math.round(w / 9))})`
      tl.to(plate, { opacity: 1, duration: 0.01, ease: 'none' }, at)
      tl.fromTo(
        text,
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: long, ease },
        at,
      )
      tl.fromTo(cursor, { x: 0 }, { x: w * scale, duration: long, ease }, at)
      tl.to(cursor, { opacity: 0, duration: 0.01, ease: 'none' }, at + long + 0.12)
      for (let i = 0; i * 0.17 < long; i++)
        cue(at + i * 0.17 + chance(i + at) * 0.05, 'type', { gain: 0.5 })
    },
    take(parent, spot, at, { x, y, by, long = 0.75, r = 18, from, shadow }) {
      const name = from ?? layerAt(at).name
      const [left, top, w, h] = boxOf(spot, at, name)
      const {
        x: dx,
        y: dy,
        zoom,
      } = cameras.filter((one) => one.at <= at).at(-1) ?? { x: 0, y: 0, zoom: 1 }
      const [cx, cy] = [box.offsetWidth / 2, box.offsetHeight / 2]
      const fromX = origin[0] + dx + cx + (edge + left * scale - cx) * zoom
      const fromY = origin[1] + dy + cy + (lid + (top - scrolled(at)) * scale - cy) * zoom
      const piece = cut(parent, name, [left, top, w, h], { x, y, scale: by, r })
      if (shadow) piece.style.boxShadow = '0 30px 70px rgb(23 22 31 / 0.2)'
      tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, at)
      tl.fromTo(
        piece,
        { x: fromX - x, y: fromY - y, scale: (scale * zoom) / by, transformOrigin: '0% 0%' },
        { x: 0, y: 0, scale: 1, duration: long, ease: 'glide' },
        at,
      )
      cue(at, 'whoosh', { long, gain: 0.4 })
      return piece
    },
    lift(spot, at, until, { by = 1.25, dx = 0, dy = 0, r = 18, from } = {}) {
      const name = from ?? layerAt(at).name
      const [x, y, w, h] = boxOf(spot, at, name)
      const piece = cut(box, name, [x, y, w, h], {
        ...{ x: edge + x * scale, y: lid + (y - scrolled(at)) * scale, scale, r },
      })
      piece.style.boxShadow = '0 30px 70px rgb(23 22 31 / 0.24)'
      tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, at)
      tl.fromTo(
        piece,
        { scale: 1, x: 0, y: 0 },
        { scale: by, x: dx, y: dy, duration: 0.55, ease: 'pop' },
        at,
      )
      tl.to(piece, { scale: 1, x: 0, y: 0, duration: 0.36, ease: 'power2.inOut' }, until - 0.4)
      tl.to(piece, { opacity: 0, duration: 0.05, ease: 'none' }, until - 0.05)
      cue(at, 'tick', { note: 67, gain: 0.7 })
      return piece
    },
    move(at, { x = origin[0], y = origin[1], zoom = 1, turn = 0, long = 0.9 }) {
      header(1, at)
      cameras.push({ at, x: x - origin[0], y: y - origin[1], zoom })
      tl.to(
        box,
        {
          ...{ x: x - origin[0], y: y - origin[1], scale: zoom, rotate: turn },
          ...{ duration: long, ease: 'glide' },
        },
        at,
      )
      cue(at, 'sweep', { long, gain: 0.4 })
    },
    near(spot, at, { zoom = 1.6, long = 0.9, to = [960, 560], turn = 0 }: Near = {}) {
      header(spot ? 0 : 1, at)
      if (!spot) {
        cameras.push({ at, x: 0, y: 0, zoom: 1 })
        tl.to(box, { x: 0, y: 0, scale: 1, rotate: 0, duration: long, ease: 'glide' }, at)
        return
      }
      const [x, y, w, h] = boxOf(spot, at)
      const mid = [edge + (x + w / 2) * scale, lid + (y + h / 2 - scrolled(at)) * scale] as const
      const centre = [box.offsetWidth / 2, box.offsetHeight / 2] as const
      const home = [origin[0] + centre[0], origin[1] + centre[1]] as const
      const goal = {
        x: to[0] - home[0] - (mid[0] - centre[0]) * zoom,
        y: to[1] - home[1] - (mid[1] - centre[1]) * zoom,
      }
      cameras.push({ at, ...goal, zoom })
      tl.to(box, { scale: zoom, rotate: turn, ...goal, duration: long, ease: 'glide' }, at)
      cue(at, 'sweep', { long, gain: 0.4 })
    },
    where(spot, at) {
      const [x, y, w, h] = boxOf(spot, at)
      return [
        origin[0] + edge + x * scale,
        origin[1] + lid + (y - scrolled(at)) * scale,
        w * scale,
        h * scale,
      ]
    },
    seen(spot, at) {
      const [x, y, w, h] = this.where(spot, at)
      const now = cameras.filter((one) => one.at <= at).at(-1) ?? { x: 0, y: 0, zoom: 1 }
      const [mx, my] = [origin[0] + box.offsetWidth / 2, origin[1] + box.offsetHeight / 2]
      return [
        mx + now.x + (x - mx) * now.zoom,
        my + now.y + (y - my) * now.zoom,
        w * now.zoom,
        h * now.zoom,
      ]
    },
  }
}

/** The phone. It comes from below at `at`. Usual places: x 1190 (right), 665 (middle) or 130 (left). */
export function phoneOn(
  film: Film,
  parent: Element,
  { x = 1190, y = 130, w = 540, at = 0 } = {},
): Screen {
  const { box, glass } = frame(parent, { x, y, w })
  if (at > 0) {
    film.tl.fromTo(
      box,
      { y: film.H, rotate: 6 },
      { y: 0, rotate: 0, duration: 0.9, immediateRender: true },
      at,
    )
    film.cue(at, 'whoosh', { long: 0.7, gain: 0.5 })
  }
  return direct(film, box, glass, 390, [x, y])
}

/** The window on a computer. */
export function windowOn(
  film: Film,
  parent: Element,
  { x = 260, y = 190, w = 1400, at = 0 } = {},
): Screen {
  const bar = 40
  const box = el(parent, 'window', { x, y, w, h: (w * 780) / 1240 + bar, r: 26 })
  el(box, '', { w, h: bar, background: '#e4e3ea' })
  for (let i = 0; i < 3; i++)
    el(box, '', { x: w - 44 - i * 34, y: 13, w: 14, h: 14, r: 7, background: '#a9a7b5' })
  const glass = el(box, '', { y: bar, w, h: (w * 780) / 1240, overflow: 'hidden' })
  if (at > 0) {
    film.tl.fromTo(
      box,
      { y: film.H, rotate: -3 },
      { y: 0, rotate: 0, duration: 0.9, immediateRender: true },
      at,
    )
    film.cue(at, 'whoosh', { long: 0.7, gain: 0.5 })
  }
  return direct(film, box, glass, 1240, [x, y])
}

/** Everything in `targets` goes: down out of the picture, one after the other. */
export function clear({ tl, H, cue }: Film, targets: Element[], at: number) {
  tl.to(targets, { y: H, rotate: 4, duration: 0.5, ease: 'power2.in', stagger: 0.05 }, at)
  cue(at, 'whoosh', { long: 0.6, gain: 0.45 })
}

/** Letters that are typed. Gives the box, and the moment at which the last one stands. The cursor goes on blinking if it may `stay`. */
export function typed(
  film: Film,
  parent: Element,
  text: string,
  at: number,
  {
    long = text.length * 0.07,
    size = 96,
    stay = true,
    ...look
  }: Look & Size & { long?: number; size?: number; stay?: boolean } = {},
): { box: HTMLElement; end: number } {
  const box = el(parent, '', { fontSize: `${size}px`, whiteSpace: 'pre', ...look })
  const [shown, cursor] = [el(box, '', {}, 'span'), el(box, '', {}, 'span')]
  for (const part of [shown, cursor]) part.style.position = 'relative'
  Object.assign(cursor.style, {
    ...{ display: 'inline-block', width: '0.055em', height: '0.86em', marginLeft: '0.05em' },
    ...{ background: 'currentColor', borderRadius: '0.03em', verticalAlign: '-0.1em' },
  })
  const time = (i: number) => at + (i / text.length) * long
  film.onFrame.push((now) => {
    shown.textContent = text.slice(0, Math.floor(clamp((now - at) / long) * text.length + 0.001))
    const writes = now > at && now < at + long
    if (!stay && now > at + long + 0.1) {
      cursor.style.opacity = '0'
      return
    }
    cursor.style.opacity =
      now >= at - 0.4 && (writes || Math.floor(now / 0.45) % 2 === 0) ? '1' : '0'
  })
  for (let i = 0; i < text.length; i += 2) film.cue(time(i), 'type', { gain: 0.55 })
  return { box, end: at + long }
}

/**
 * Another colour behind everything in `parent`. It opens from a place, or comes softly without one, and goes at `until`. A later
 * one lies over the earlier ones.
 */
export function behind(
  { tl, W, H, cue }: Film,
  parent: Element,
  colour: string,
  at: number,
  { from, until }: { from?: [x: number, y: number]; until?: number } = {},
): HTMLElement {
  const node = el(parent, 'ground', { inset: '0', background: colour })
  const last = [...parent.children].filter((one) => one !== node && one.matches('.ground')).at(-1)
  if (last) last.after(node)
  else parent.prepend(node)
  if (from) {
    const [x, y] = from
    tl.fromTo(
      node,
      { clipPath: `inset(${y}px ${W - x}px ${H - y}px ${x}px round 60px)` },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.6, ease: 'glide' },
      at,
    )
    cue(at, 'whoosh', { long: 0.55, gain: 0.45 })
  } else tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, at)
  if (until !== undefined) tl.to(node, { opacity: 0, duration: 0.35, ease: 'none' }, until)
  return node
}

/** A full picture shrinks to a place, such as a tile, and is gone there. */
export function shrink(
  { tl, W, H, cue }: Film,
  picture: Element,
  at: number,
  [x, y, w, h]: [x: number, y: number, w: number, h: number],
  { r = 20, long = 0.6 } = {},
) {
  tl.fromTo(
    picture,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
    {
      clipPath: `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px round ${r}px)`,
      ...{ duration: long, ease: 'glide', immediateRender: false },
    },
    at,
  )
  tl.to(picture, { opacity: 0, duration: 0.12, ease: 'none' }, at + long - 0.02)
  cue(at, 'whoosh', { long, gain: 0.5 })
}

/** A short word with a line to what it is about. `side` is where the word stands. */
export function note(
  film: Film,
  parent: Element,
  text: string,
  [x, y]: [x: number, y: number],
  at: number,
  until: number,
  {
    side = 'left',
    long = 150,
    size = 40,
  }: { side?: 'left' | 'right'; long?: number; size?: number } = {},
) {
  const { tl, cue } = film
  const way = side === 'left' ? -1 : 1
  const line = el(parent, '', {
    ...{ x: side === 'left' ? x - long : x, y: y - 2, w: long, h: 4, r: 2 },
    background: 'var(--ink)',
    transformOrigin: side === 'left' ? '100% 50%' : '0% 50%',
  })
  const dot = el(parent, '', { x: x - 9, y: y - 9, w: 18, h: 18, r: 9, background: 'var(--ink)' })
  const { box, all } = words(parent, text, size, { letterSpacing: '-0.025em', lineHeight: '1.15' })
  const wide = box.offsetWidth
  box.style.left = `${side === 'left' ? x - long - 20 - wide : x + long + 20}px`
  box.style.top = `${y - box.offsetHeight / 2}px`
  tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'pop' }, at)
  tl.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.35 }, at + 0.06)
  rise(film, all, at + 0.22, { each: 0.03 })
  cue(at, 'tick', { note: 64, gain: 0.5, pan: way * 0.4 })
  leave(film, all, until - 0.36, { each: 0.01 })
  tl.to(line, { scaleX: 0, duration: 0.25, ease: 'power2.in' }, until - 0.3)
  tl.to(dot, { scale: 0, duration: 0.2, ease: 'power2.in' }, until - 0.2)
}

/** A number that counts. */
export function count(
  film: Film,
  target: HTMLElement,
  from: number,
  to: number,
  at: number,
  long: number,
  text: (n: number) => string = (n) => `${Math.round(n)}`,
) {
  film.onFrame.push((time) => {
    const t = clamp((time - at) / long)
    target.textContent = text(from + (to - from) * (1 - (1 - t) ** 3))
  })
}
export { between, clamp }

/** Words on a dark tile, for when the picture fills everything. By itself at the bottom, in the middle. */
export function caption(
  film: Film,
  parent: Element,
  text: string,
  at: number,
  { until, size = 64, x, y }: { until?: number; size?: number; x?: number; y?: number } = {},
): number {
  const { tl, W, H } = film
  const end = until ?? at + timeFor(text)
  const card = el(parent, '', { background: '#17161f', color: '#fff', r: size * 0.5, zIndex: '4' })
  const { box, all } = words(card, text, size, {
    ...{ x: size * 0.6, y: size * 0.38, fontWeight: '700', letterSpacing: '-0.035em' },
    lineHeight: '1.12',
  })
  const [w, h] = [box.offsetWidth + size * 1.2, box.offsetHeight + size * 0.76]
  Object.assign(card.style, {
    ...{ width: `${w}px`, height: `${h}px` },
    ...{ left: `${x ?? (W - w) / 2}px`, top: `${y ?? H - h - 70}px` },
  })
  tl.fromTo(
    card,
    { scale: 0.4, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.45, ease: 'pop' },
    at - 0.05,
  )
  rise(film, all, at + 0.08, { each: 0.045 })
  tl.to(card, { scale: 0.6, opacity: 0, duration: 0.24, ease: 'power2.in' }, end - 0.28)
  return end
}

/**
 * Something written on the photograph that was shown last appears letter by letter: `spot` holds the words, and `colour` is
 * what is behind them.
 */
export function letters(
  film: Film,
  screen: Screen,
  [x, y, w, h]: [x: number, y: number, w: number, h: number],
  at: number,
  letters: number,
  { each = 0.09, colour = 'var(--bg)' } = {},
): number {
  const holder = screen.glass.lastElementChild ?? screen.glass
  const s = screen.scale
  const cover = el(holder, '', { x: x * s, y: y * s, w: w * s, h: h * s, background: colour })
  const caret = el(holder, '', { x: x * s, y: y * s, w: 2 * s, h: h * s, background: 'var(--ink)' })
  const end = at + letters * each
  for (let i = 1; i <= letters; i++) {
    const time = at + (i - 1) * each
    film.tl.set([cover, caret], { x: (w * s * i) / letters }, time)
    film.tl.set(cover, { width: w * s * (1 - i / letters) }, time)
    film.cue(time, 'type', { gain: 0.6 })
  }
  film.tl.set(caret, { opacity: 0 }, end + 0.35)
  return end
}

/**
 * A piece of a photograph travels: out of the phone (`from` is what `seen` says) or from anywhere, to `to`. Both are places
 * in the film, and the height follows from the width.
 */
export function fly(
  { tl, cue }: Film,
  parent: Element,
  name: string,
  spot: Spot,
  { from, to, at, long = 0.75 }: { from: number[]; to: number[]; at: number; long?: number },
  {
    r = 18,
    ease = 'glide',
    turn = 0,
    quiet = false,
  }: { r?: number; ease?: string; turn?: number; quiet?: boolean } = {},
): HTMLElement {
  const [, , w] = typeof spot === 'string' ? place(name, spot) : spot
  const [x = 0, y = 0, wide = w] = to
  const [fx = 0, fy = 0, narrow = w] = from
  const piece = cut(parent, name, spot, { x, y, scale: wide / w, r })
  piece.style.transformOrigin = '0 0'
  tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, at)
  tl.fromTo(
    piece,
    { x: fx - x, y: fy - y, scale: narrow / wide, rotate: turn },
    { x: 0, y: 0, scale: 1, rotate: 0, duration: long, ease },
    at,
  )
  if (!quiet) cue(at, 'sweep', { long: long * 0.8, gain: 0.35 })
  return piece
}

/** The camera is never quite still: everything in `box` floats a little, so that a picture which is being read stays alive. */
export function float(film: Film, box: HTMLElement) {
  film.onFrame.push((time) => {
    const x = Math.sin(time * 0.55) * 9
    const y = Math.sin(time * 0.41 + 1) * 7
    const scale = 1.009 + Math.sin(time * 0.7) * 0.009
    box.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
  })
}

/** A goal, plan, milestone, task or habit as an idea: a drawn card. With `ring` it can be done, by `fill` of the kit. */
export function card(
  parent: Element,
  area: Area,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  {
    kind,
    name,
    glyph,
    ring = false,
    size = kind ? h * 0.28 : h * 0.34,
    small = h * 0.17,
  }: {
    kind?: string
    name: string
    glyph?: IconName
    ring?: boolean
    size?: number
    small?: number
  },
): Tile {
  const box = el(parent, 'tile', { x, y, w, h, r: Math.min(h * 0.2, Math.max(40, h * 0.13)) })
  box.dataset.area = area
  const pad = Math.min(h * 0.18, Math.max(40, h * 0.12))
  const face = (layer: HTMLElement) => {
    const lead = kind ? small * 1.15 : size
    if (glyph) icon(layer, glyph, lead, { x: pad, y: kind ? pad : (h - lead) / 2 })
    if (kind) {
      const at = { x: pad + (glyph ? lead * 1.35 : 0), y: pad + small * 0.06 }
      words(layer, kind, small, { ...at, letterSpacing: '-0.02em' })
    }
    const at = kind ? { x: pad, y: h - pad - size * 1.02 } : { x: pad, y: (h - size) / 2 }
    if (!kind && glyph) at.x += lead * 1.4
    words(layer, name, size, { ...at, letterSpacing: '-0.035em', fontWeight: '800' })
  }
  const off = el(box, '', { inset: '0' })
  face(off)
  const solid = el(box, 'solid')
  const on = el(box, 'on')
  face(on)
  const round = kind ? small * 1.35 : size * 1.05
  const top = kind ? pad * 0.9 : (h - round) / 2
  if (ring)
    el(off, '', {
      ...{ x: w - pad - round, y: top, w: round, h: round, r: round },
      border: `${Math.max(3, round * 0.08)}px solid currentColor`,
    })
  const tick = icon(on, 'check', round * 1.15, { x: w - pad - round * 1.08, y: top - round * 0.07 })
  tick.style.strokeWidth = '3'
  if (!ring) tick.style.display = 'none'
  // Sharp at every size, however near the camera goes.
  for (const word of box.querySelectorAll('b')) word.style.willChange = 'auto'
  return { box, solid, on, tick, area, size: h, mid: [x + w / 2, y + h / 2] }
}

/** A milestone as the app draws it: a circle that fills from below, and a full one with a tick once it is reached. */
export function mark(
  { tl }: Film,
  parent: Element,
  [x, y]: [x: number, y: number],
  r: number,
  area: Area,
) {
  const line = Math.min(r * 0.13, 24)
  const box = el(parent, '', { x: x - r, y: y - r, w: r * 2, h: r * 2, r })
  box.dataset.area = area
  Object.assign(box.style, { background: 'var(--bg)', overflow: 'hidden' })
  const level = el(box, '', { inset: '0', background: 'var(--area)' })
  tl.set(level, { yPercent: 100 }, 0)
  el(box, '', { inset: '0', borderRadius: '50%', border: `${line}px solid var(--ink)` })
  const full = el(box, '', { inset: '0', background: 'var(--area)', color: 'var(--on-area)' })
  full.style.opacity = '0'
  const tick = icon(full, 'check', r * 1.15, { x: r * 0.425, y: r * 0.45 })
  tick.style.strokeWidth = '3'
  return {
    box,
    /** `part` of it, from 0 to 1, is done. */
    fill: (part: number, at: number, long = 0.6) => {
      tl.to(level, { yPercent: 100 - part * 100, duration: long, ease: 'glide' }, at)
    },
    done: (at: number) => {
      tl.to(full, { opacity: 1, duration: 0.14, ease: 'none' }, at)
      tl.fromTo(tick, { scale: 0.3 }, { scale: 1, duration: 0.45, ease: 'pop' }, at)
    },
    undo: (at: number) => {
      tl.to(full, { opacity: 0, duration: 0.2, ease: 'none' }, at)
    },
  }
}

/** Something lands: from small to its size, with a note. */
export function pop(film: Film, target: Element, at: number, note?: number, turn = 0) {
  film.tl.fromTo(
    target,
    { scale: 0, rotate: turn },
    { scale: 1, rotate: 0, duration: 0.55, ease: 'pop' },
    at,
  )
  if (note) film.cue(at + 0.04, 'pop', { note, gain: 0.8 })
}

/** A line that draws itself from one place to another. */
export function link(
  { tl }: Film,
  parent: Element,
  [x1, y1]: readonly [number, number],
  [x2, y2]: readonly [number, number],
  at: number,
  { long = 0.45, thick = 6, colour = 'var(--ink)', ease = 'power2.inOut' } = {},
): HTMLElement {
  const [w, rotate] = [Math.hypot(x2 - x1, y2 - y1), (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI]
  const line = el(parent, '', { x: x1, y: y1 - thick / 2, w, h: thick, r: thick / 2 })
  Object.assign(line.style, { background: colour, transformOrigin: '0 50%' })
  tl.fromTo(line, { scaleX: 0, rotate }, { scaleX: 1, rotate, duration: long, ease }, at)
  return line
}

const DARK: Partial<Record<Area, string>> = {
  ...{ health: '#4d2626', education: '#504121', relationships: '#40162e', others: '#32303a' },
  ...{ mental: '#203c4c', spiritual: '#1d1635', personal: '#10232b', financial: '#244239' },
}
/** A card as it is in the dark. */
export function night<T extends { box: HTMLElement; area: Area }>(one: T): T {
  one.box.style.setProperty('--area-tint', DARK[one.area] ?? '#1e1d27')
  one.box.style.color = '#f4f3f8'
  return one
}

/**
 * A new ground covers the picture, and everything that was there: from one side, or out of a place. What comes on it has to
 * be made after it.
 */
export function ground(
  { tl, cue, W, H }: Film,
  parent: Element,
  colour: string | Area,
  at: number,
  from: 'left' | 'right' | 'up' | 'down' | readonly [number, number, number, number] = 'up',
  long = 0.6,
): HTMLElement {
  const box = el(parent, '', { x: -40, y: -40, w: W + 80, h: H + 80 })
  if (/^[a-z]+$/.test(colour)) {
    box.dataset.area = colour
    box.style.background = 'var(--area)'
  } else box.style.background = colour
  const [w, h] = [W + 80, H + 80]
  // Four different numbers: the browser would shorten equal ones, and then nothing fits together.
  const shut =
    typeof from !== 'string'
      ? `${from[1] + 40}px ${w - from[0] - from[2] - 39}px ${h - from[1] - from[3] - 38}px ${from[0] + 40}px round 48px`
      : {
          left: `1px ${w}px 2px 0px round 0px`,
          right: `1px 0px 2px ${w}px round 0px`,
          up: `${h}px 1px 0px 2px round 0px`,
          down: `0px 1px ${h}px 2px round 0px`,
        }[from]
  tl.fromTo(box, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none' }, at)
  tl.fromTo(
    box,
    { clipPath: `inset(${shut})` },
    { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: long, ease: 'swoop' },
    at,
  )
  cue(at, 'whoosh', { long, gain: 0.5 })
  return box
}

/** A link with corners, and a small tile that runs along it to show what flows. Gives its lines. */
export function route(
  film: Film,
  parent: Element,
  points: (readonly [number, number])[],
  at: number,
  { long = 0.6, thick = 8, colour = '#fff', tile = 0, area = 'health' as Area } = {},
): HTMLElement[] {
  const { tl } = film
  const lengths = points.slice(1).map(([x, y], i) => {
    const [a = 0, b = 0] = points[i] ?? []
    return Math.hypot(x - a, y - b)
  })
  const all = lengths.reduce((sum, one) => sum + one, 0)
  const runner = el(parent, '', { x: -tile / 2, y: -tile / 2, w: tile, h: tile, r: tile * 0.28 })
  runner.dataset.area = area
  Object.assign(runner.style, { background: 'var(--area)', zIndex: '2' })
  const [x0 = 0, y0 = 0] = points[0] ?? []
  tl.fromTo(runner, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none' }, at)
  tl.fromTo(runner, { x: x0, y: y0 }, { x: x0, y: y0, duration: 0.01 }, at)
  let start = at + 0.01
  const lines = lengths.map((one, i) => {
    const from = points[i] ?? ([0, 0] as const)
    const to = points[i + 1] ?? from
    const share = (long * one) / all
    // At a corner both lines go on for half their width, so that it is round.
    const [ux, uy] = [(to[0] - from[0]) / (one || 1), (to[1] - from[1]) / (one || 1)]
    const [a, b] = [i ? thick / 2 : 0, i < lengths.length - 1 ? thick / 2 : 0]
    const ends = [
      [from[0] - ux * a, from[1] - uy * a],
      [to[0] + ux * b, to[1] + uy * b],
    ] as const
    const line = link(film, parent, ...ends, start, { long: share, thick, colour, ease: 'none' })
    tl.to(runner, { x: to[0], y: to[1], duration: share, ease: 'none' }, start)
    start += share
    return line
  })
  tl.to(runner, { opacity: 0, duration: 0.08, ease: 'none' }, start)
  return lines
}

/** Something drawn becomes full of colour, or pale again, at any size it is shown in. */
export function light(
  { tl, cue }: Film,
  { solid, on }: Pick<Tile, 'solid' | 'on'>,
  at: number,
  note?: number,
  opacity = 1,
) {
  tl.to([solid, on], { opacity, duration: 0.2, ease: 'none' }, at)
  if (note) cue(at, 'pop', { note })
}
