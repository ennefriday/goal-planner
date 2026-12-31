import type { IconName } from '../icons'
import {
  type Area,
  between,
  chance,
  clamp,
  el,
  type Film,
  icon,
  mix,
  NOTE,
  tap,
  words,
} from '../kit'
import { chapter, INTRO, phoneOn, say } from './kit'

export const duration = 40.3
const [W, H] = [1920, 1080]

const AREAS: [area: Area, name: string, glyph: IconName, chip: [x: number, y: number]][] = [
  ['health', 'Health|and fitness', 'heart-pulse', [40, 471]],
  ['education', 'Education', 'graduation-cap', [40, 523]],
  ['career', 'Career', 'briefcase', [187, 523]],
  ['business', 'Business', 'store', [40, 575]],
  ['financial', 'Financial', 'wallet', [175, 575]],
  ['relationships', 'Relationships', 'users', [40, 627]],
  ['spiritual', 'Spiritual', 'flame', [209, 627]],
  ['mental', 'Mental', 'brain', [40, 679]],
  ['personal', 'Personal', 'user', [166, 679]],
  ['others', 'Others', 'shapes', [40, 731]],
]
type Rect = [x: number, y: number, w: number, h: number]
const TILE = [330, 296] as const
const GAP = 24
const inGrid = (i: number): Rect => [
  (W - 5 * TILE[0] - 4 * GAP) / 2 + (i % 5) * (TILE[0] + GAP),
  352 + Math.floor(i / 5) * (TILE[1] + GAP),
  ...TILE,
]
const mixRect = (a: Rect, b: Rect, t: number) => a.map((n, i) => mix(n, b[i] ?? 0, t)) as Rect

/** Ten colours for ten parts of life, pale until something is done, and never without an icon and a name. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 2, duration, [inGrid(7)[0] + TILE[0] / 2, inGrid(7)[1] + TILE[1] / 2])

  // When what happens.
  const COLUMNS = INTRO - 0.1
  const first = COLUMNS + 0.95
  const step = 0.66
  const GRID = first + 10 * step + 0.1
  const PALE = GRID + 3
  const DONE = PALE + 2.5
  const OWN = DONE + 3.1
  const GOAL = OWN + 5.1
  const ALONE = GOAL + 9.5

  const phone = phoneOn(film, box, { x: 1190, y: 120, w: 540, at: OWN - 0.15 })
  phone.show('goal-new-open-a', 0)
  const DOWN = 200
  const chipOf = ([x, y]: [number, number]): Rect => {
    const [px, py, pw, ph] = phone.where([x, y - DOWN, 28, 28], 0)
    return [px, py, pw, ph]
  }
  phone.scroll(DOWN, OWN - 0.1, 0.01)

  // The ten. First as columns that open one after the other, then as tiles.
  const layer = el(box, '', { inset: '0', zIndex: '2' })
  const tiles = AREAS.map(([area, name, glyph]) => {
    const tile = el(layer, 'tile', { x: 0, y: 0 })
    tile.dataset.area = area
    const off = el(tile, '', { inset: '0' })
    const solid = el(tile, 'solid')
    const on = el(tile, 'on')
    const small = [off, on].map((face) => {
      const inner = el(face, '', { inset: '0' })
      icon(inner, glyph, 74, { x: 26, y: 28 })
      words(inner, name.replace('|', ' '), 46, {
        ...{ x: 28, w: 290, bottom: '26px', top: 'auto', lineHeight: '1.05', fontWeight: '800' },
      })
      return inner
    })
    const tick = icon(on, 'check', 74, { y: 28, right: '26px', strokeWidth: '2.8' })
    tick.style.left = 'auto'
    const large = el(tile, 'on', { opacity: '1' })
    icon(large, glyph, 210, { x: 46, y: 420, strokeWidth: '1.8' })
    words(large, name, 122, {
      ...{ x: 52, y: 690, fontWeight: '800', letterSpacing: '-0.05em', lineHeight: '0.95' },
    })
    return { tile, off, solid, on, small, tick, large }
  })

  const columns = (time: number): Rect[] => {
    const wide = AREAS.map((_, i) => {
      const open = between(time, first + (i - 0.4) * step, first + (i + 0.15) * step)
      const shut = between(time, first + (i + 0.6) * step, first + (i + 1.15) * step)
      return 1 + 9 * open * (1 - shut)
    })
    const all = wide.reduce((a, b) => a + b, 0)
    let x = 0
    return wide.map((part, i) => {
      const w = (part / all) * W
      const up = 1 - (1 - clamp((time - COLUMNS - i * 0.05) / 0.6)) ** 3
      const rect: Rect = [x, (1 - up) * H, w + 1, H]
      x += w
      return rect
    })
  }
  const BACK = ALONE - 0.55
  film.onFrame.push((time) => {
    const beside = columns(Math.min(time, GRID + 1))
    for (const [i, { tile }] of tiles.entries()) {
      const area = AREAS[i]
      const column = beside[i]
      if (!area || !column) continue
      const g = between(time, GRID + (i % 5) * 0.04, GRID + 0.7 + (i % 5) * 0.04)
      const c = between(time, OWN + 0.35 + i * 0.035, OWN + 1 + i * 0.035)
      const b = between(time, BACK + i * 0.03, BACK + 0.75 + i * 0.03)
      const [x, y, w, h] = mixRect(mixRect(column, inGrid(i), g), chipOf(area[3]), c * (1 - b))
      Object.assign(tile.style, {
        ...{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` },
        borderRadius: `${Math.min(w, h) * 0.14 * g}px`,
        // The app has its own icon there.
        opacity: `${c >= 1 && b <= 0 ? 0 : 1}`,
      })
    }
  })
  cue(COLUMNS, 'whoosh', { long: 0.9, gain: 0.7 })
  for (const [i, [area]] of AREAS.entries())
    cue(first + i * step, 'pop', {
      note: NOTE[area] + (area === 'others' ? -5 : 0),
      pan: i / 6 - 0.75,
    })
  const head = film.stage.querySelector('.head')
  if (head) {
    tl.to(head, { opacity: 0, duration: 0.2, ease: 'none' }, COLUMNS)
    tl.to(head, { opacity: 1, duration: 0.3, ease: 'none' }, GRID + 0.5)
  }

  const title = { x: 87, y: 150, size: 150 }
  cue(GRID, 'whoosh', { long: 0.8, gain: 0.6 })
  for (const { small, large, tick } of tiles) {
    tl.to(large, { opacity: 0, duration: 0.2, ease: 'none' }, GRID)
    tl.fromTo(small, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, GRID + 0.4)
    tl.set(tick, { opacity: 0 }, 0)
  }
  for (const { solid, on } of tiles) tl.set([solid, on], { opacity: 1 }, 0)
  say(film, box, 'Ten parts of life.', GRID + 0.35, { ...title, until: PALE + 0.1 })

  // Colour is for what is done.
  say(film, box, 'Pale at first.', PALE + 0.1, { ...title, until: DONE })
  for (const [i, { solid, on, tick }] of tiles.entries()) {
    tl.to([solid, on], { opacity: 0, duration: 0.35, ease: 'none' }, PALE + 0.1 + i * 0.05)
    tl.set(tick, { opacity: 1 }, PALE + 1)
  }
  cue(PALE + 0.1, 'sweep', { long: 0.8, gain: 0.5 })
  const doIt = (i: number, at: number, quiet = false) => {
    const one = tiles[i]
    const area = AREAS[i]?.[0]
    if (!one || !area) return
    tl.to([one.solid, one.on], { opacity: 1, duration: 0.18, ease: 'none' }, at)
    tl.fromTo(one.tick, { scale: 0.3 }, { scale: 1, duration: 0.42, ease: 'pop' }, at)
    tl.to(one.tile, { scale: 0.94, duration: 0.09, ease: 'power2.out' }, at - 0.07)
    tl.to(one.tile, { scale: 1, duration: 0.42, ease: 'pop' }, at + 0.02)
    cue(at, 'pop', { note: NOTE[area], gain: quiet ? 0.5 : 1 })
  }
  say(film, box, 'Done, and it fills in.', DONE, { ...title, until: OWN + 0.1 })
  const over = el(box, '', { inset: '0', zIndex: '3' })
  for (const [n, i] of [0, 7, 4].entries()) {
    const at = DONE + 0.75 + n * 0.62
    const [x, y, w, h] = inGrid(i)
    tap(film, over, x + w / 2, y + h / 2, at, 110)
    doIt(i, at)
  }

  // They go to their places in the real app.
  cue(OWN + 0.35, 'whoosh', { long: 0.9, gain: 0.6 })
  for (const { solid, on, small } of tiles) {
    tl.to([solid, on], { opacity: 1, duration: 0.2, ease: 'none' }, OWN + 0.7)
    tl.to(small, { opacity: 0, duration: 0.15, ease: 'none' }, OWN + 0.4)
  }
  for (const { tick } of tiles) tl.to(tick, { opacity: 0, duration: 0.15, ease: 'none' }, OWN + 0.4)
  let t = say(film, box, 'Your own|areas, too.', OWN + 0.9, {
    x: 120,
    y: 330,
    size: 170,
    until: GOAL,
  })
  phone.near([24, 500, 342, 320], OWN + 1.1, { zoom: 1.5, to: [1420, 600] })
  phone.lift([24, 775, 129, 44], OWN + 2.1, OWN + 3.1, { by: 1.35, dx: 24 })
  phone.lift([148, 723, 122, 44], OWN + 3, GOAL - 0.1, { by: 1.6, dx: 30 })
  say(film, box, 'A name, an icon and one of the ten colours.', OWN + 2.3, {
    ...{ x: 126, y: 730, w: 800, size: 56, until: GOAL },
  })

  // One goal alone.
  phone.show('goal-page', t - 0.1, 'push')
  phone.near([16, 80, 358, 320], t, { zoom: 1.35, to: [1400, 560] })
  const pick = t + 3.7
  phone.tap([340, 28, 44, 36], t + 1.15)
  phone.show('goal-menu', t + 1.3)
  phone.near([0, 332, 390, 512], t + 1.3, { zoom: 1.35, to: [1400, 580], long: 0.7 })
  phone.tap('button:Colour', t + 2.3)
  phone.show('goal-colour', t + 2.45)
  phone.near([0, 552, 390, 292], t + 2.45, { zoom: 1.65, to: [1420, 560], long: 0.7 })
  phone.tap('choice:Violet', pick)
  phone.show('goal-recoloured', pick + 0.25)
  cue(pick + 0.27, 'pop', { note: NOTE.spiritual, gain: 1.1 })
  phone.near([16, 80, 358, 620], pick + 0.45, { zoom: 1.2, to: [1400, 580] })
  t = say(film, box, 'A goal can|have its own|colour.', t + 0.3, {
    ...{ x: 120, y: 290, size: 134, until: pick + 0.4 },
  })
  t = say(film, box, 'Everything|in it follows.', t, { x: 120, y: 340, size: 140, until: t + 2.6 })
  phone.lift([16, 230, 358, 160], pick + 1.3, t - 0.1, { by: 1.1 })
  say(film, box, 'Its icon and|name stay.', t, { x: 120, y: 340, size: 150, until: ALONE })
  phone.near([12, 80, 270, 130], t - 0.2, { zoom: 2.1, to: [1440, 470] })
  phone.lift([10, 156, 232, 24], t + 0.6, ALONE - 0.3, { by: 1.15, dx: 22, r: 10 })

  // Without its colour everything can still be told apart.
  tl.to(phone.box, { y: 1900, duration: 0.6, ease: 'power2.in' }, BACK - 0.1)
  cue(BACK, 'whoosh', { long: 0.8, gain: 0.6 })
  if (head) tl.to(head, { opacity: 1, duration: 0.3, ease: 'none' }, BACK)
  for (const { small, tick } of tiles)
    tl.to([...small, tick], { opacity: 1, duration: 0.2, ease: 'none' }, BACK + 0.5)
  t = say(film, box, 'Colour never works alone.', ALONE + 0.1, { ...title, until: ALONE + 2.7 })
  film.onFrame.push((time) => {
    if (time < ALONE) return
    for (const [i, { tile }] of tiles.entries()) {
      const wait = chance(i + 4) * 0.35
      const grey =
        between(time, ALONE + 0.9 + wait, ALONE + 1.3 + wait) -
        between(time, duration - 1.7 + i * 0.06, duration - 1.4 + i * 0.06)
      tile.style.filter = grey > 0 ? `grayscale(${grey})` : ''
    }
  })
  cue(ALONE + 0.9, 'sweep', { long: 0.8, gain: 0.5 })
  say(film, box, 'An icon, a name, a tick.', t, { ...title, until: duration + 1 })
  for (const [i, { tick, small }] of tiles.entries()) {
    const at = t + 0.5 + (i % 5) * 0.05
    const [, mark] = small
    if (!mark) continue
    for (const [n, target] of [mark.children[0], mark.children[1], tick].entries()) {
      if (!target) continue
      const from = at + n * 0.45
      tl.to(target, { scale: 1.18, duration: 0.16, transformOrigin: '20% 60%' }, from)
      tl.to(target, { scale: 1, duration: 0.3, ease: 'pop' }, from + 0.16)
    }
  }
  for (const n of [0, 1, 2]) cue(t + 0.6 + n * 0.45, 'tick', { note: 64 + n * 3, gain: 0.7 })
  for (const [i, [area]] of AREAS.entries())
    if (i % 2) cue(duration - 1.7 + i * 0.06, 'pop', { note: NOTE[area], gain: 0.5 })
}
