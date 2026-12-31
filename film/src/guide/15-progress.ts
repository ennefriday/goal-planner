import { el, type Film, rise, words } from '../kit'
import { cut } from '../photo'
import { chapter, count, INTRO, phoneOn, say } from './kit'

export const duration = 46.9
type Box = [x: number, y: number, w: number, h: number]
const OUT = 'inset(100% 0% 0% 0%)'
const AWAY = 'inset(0% 100% 0% 0%)'
const ALL = 'inset(0% 0% 0% 0%)'

/** One long wall of the app's own charts. The camera goes from one question to the next, and each one draws its answer. */
export function build(film: Film) {
  const { tl, cue, W, H } = film
  const box = chapter(film, 15, duration, [1330, 300])
  const world = el(box, '', { inset: '0' })
  let [col, row] = [0, 0]
  /** The next picture lies beside, under or over this one, and the camera goes there. */
  const go = (right: number, down: number, at: number) => {
    col += right
    row += down
    tl.to(world, { x: -col * W, y: -row * H, duration: 0.85, ease: 'glide' }, at - 0.45)
    cue(at - 0.45, 'whoosh', { long: 0.8, gain: 0.45, pan: right * 0.5 })
    return el(world, '', { x: col * W, y: row * H, w: W, h: H })
  }
  const big = { fontWeight: '800', letterSpacing: '-0.05em' }

  // How much got done: a week, a month, a year.
  let at = INTRO + 0.15
  let page = el(world, '', { inset: '0' })
  say(film, page, 'How much|got done?', at, { x: 120, y: 330, size: 140, until: null })
  const by = 2.45
  for (const [i, [unit, top]] of (
    [
      ['week', 372],
      ['month', 372],
      ['year', 356],
    ] as const
  ).entries()) {
    const name = `progress-${unit}-long`
    const from = at + 0.2 + i * 2.05
    const until = from + 2.05
    const group = el(page, '', { x: 910, y: 0 })
    cut(group, name, [16, 96, 358, 52], { x: 0, y: 150, scale: by, r: 14 })
    cut(group, name, [16, 292, 358, 62], { x: 0, y: 310, scale: by, r: 0 })
    tl.fromTo(group, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, from)
    if (i < 2) tl.to(group, { opacity: 0, duration: 0.12, ease: 'none' }, until)
    bars(
      film,
      group,
      name,
      [16, top, 358, 556 - top],
      unit === 'year' ? 12 : unit === 'week' ? 7 : 5,
      from,
      {
        ...{ x: 0, y: 470 + (top - 372) * by, scale: by },
      },
    )
  }

  // The year, as one long row, and then for one habit alone.
  at += 6.9
  page = go(1, 0, at)
  say(film, page, 'Which days were full?', at, { x: 120, y: 190, size: 130, until: at + 2.9 })
  const halves: Box[] = [
    [14, 134, 362, 120],
    [14, 261, 362, 120],
  ]
  for (const [n, name] of ['block-year', 'block-year-habit'].entries())
    for (const [i, half] of halves.entries()) {
      const part = cut(page, name, half, { x: 60 + i * 905, y: 440, scale: 2.5, r: 0 })
      const from = at + (n ? 2.75 : -0.1) + i * 0.62
      // The two halves are one row here, so July is named once.
      if (!i) el(part, '', { x: 340 * 2.5, y: 0, w: 60, h: 44, background: '#fff' })
      tl.fromTo(part, { clipPath: AWAY }, { clipPath: ALL, duration: 0.62, ease: 'none' }, from)
      if (!i) cue(from, 'rise', { long: 1.3, gain: 0.5 })
    }
  const pick = cut(page, 'block-year-habit', [16, 75, 208, 46], {
    x: 120,
    y: 820,
    scale: 2.6,
    r: 14,
  })
  tl.fromTo(pick, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, at + 2.6)
  say(film, page, 'And for one habit?', at + 2.95, { x: 120, y: 190, size: 130, until: null })

  // How steady each habit is.
  at += 6
  page = go(0, 1, at)
  say(film, page, 'How steady is each habit?', at, { x: 120, y: 180, size: 120, until: null })
  for (let i = 0; i < 6; i++) {
    const place = { x: 90 + (i % 2) * 890, y: 390 + Math.floor(i / 2) * 215, scale: 2.36 }
    const spot: Box = [14, 100 + i * 88.7, 362, 74]
    const line = cut(page, 'block-habits', spot, { ...place, r: 0 })
    const from = at - 0.25 + i * 0.1
    tl.fromTo(line, { y: 700 }, { y: 0, duration: 0.55 }, from)
    const lid = el(line, '', {
      x: 53 * 2.36,
      y: 31 * 2.36,
      w: 268 * 2.36,
      h: 16 * 2.36,
      background: '#fff',
    })
    tl.fromTo(
      lid,
      { scaleX: 1, transformOrigin: '100% 50%' },
      { scaleX: 0, duration: 0.9, ease: 'power2.out' },
      from + 0.45,
    )
    cue(from + 0.5, 'tick', { note: 60 + i * 2, gain: 0.5 })
  }

  // How far the goals moved.
  at += 3.7
  page = go(-1, 0, at)
  say(film, page, 'How far did the goals move?', at, { x: 120, y: 180, size: 120, until: null })
  for (let i = 0; i < 4; i++) {
    const place = { x: 90 + (i % 2) * 890, y: 360 + Math.floor(i / 2) * 345, scale: 2.36 }
    const from = at - 0.2 + i * 0.12

    const name = cut(page, 'block-goals', [14, 82 + i * 184, 366, 72], { ...place, r: 0 })
    tl.fromTo(name, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.4 }, from)
    const line = cut(page, 'block-goals', [14, 180 + i * 184, 366, 58], {
      ...{ ...place, y: place.y + 72 * 2.36, r: 0 },
    })
    tl.fromTo(
      line,
      { clipPath: AWAY },
      { clipPath: ALL, duration: 1.3, ease: 'power1.inOut' },
      from + 0.25,
    )
  }
  cue(at + 0.35, 'rise', { long: 1.4, gain: 0.5 })

  // The tasks, and the faces of the evenings.
  at += 3.7
  page = go(0, 1, at)
  say(film, page, 'How many tasks,', at, { x: 120, y: 180, size: 120, until: null })
  bars(film, page, 'block-tasks', [16, 82, 358, 182], 5, at - 0.15, { x: 120, y: 350, scale: 2.3 })
  for (const [i, x] of [15.7, 138.6, 261.4].entries()) {
    const part = cut(page, 'block-tasks', [x, 281, 112, 75], {
      x: 120 + i * 283,
      y: 800,
      scale: 2.3,
      r: 16,
    })
    tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, at + 0.8 + i * 0.14)
    cue(at + 0.82 + i * 0.14, 'pop', { note: 57 + i * 5, gain: 0.6 })
  }
  say(film, page, 'and how it felt?', at + 1.7, { x: 1060, y: 180, size: 120, until: null })
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 7; i++) {
      const spot: Box = [15 + 52.05 * i, 138 + 52 * j, 50, 50]
      const face = cut(page, 'block-mood', spot, {
        x: 1060 + i * 112,
        y: 370 + j * 112,
        scale: 2.12,
        r: 16,
      })
      const from = at + 1.8 + (i + j * 7) * 0.035
      tl.fromTo(
        face,
        { scale: 0, rotate: -30 },
        { scale: 1, rotate: 0, duration: 0.35, ease: 'pop' },
        from,
      )
      if ((i + j) % 3 === 0 && j < 4)
        cue(from, 'tick', { note: 62 + ((i + j * 3) % 6) * 2, gain: 0.4 })
    }

  // Where it went, by part of life.
  at += 4.4
  page = go(1, 0, at)
  say(film, page, 'Where|did it all|go?', at, { x: 120, y: 330, size: 150, until: null })
  const walls: Box[] = [
    [15.5, 75, 142, 182.5],
    [161, 75, 107, 162],
    [272, 75, 102.5, 162],
    [15.5, 262, 142, 133],
    [161, 241.5, 97, 153.5],
    [262, 241.5, 112, 153.5],
  ]
  for (const [i, spot] of walls.entries()) {
    const part = cut(page, 'block-areas', spot, {
      ...{ x: 830 + (spot[0] - 15) * 2.75, y: 130 + (spot[1] - 75) * 2.75, scale: 2.75, r: 20 },
    })
    const from = at - 0.15 + i * 0.13
    tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, from)
    cue(from + 0.02, 'pop', { note: [69, 57, 67, 60, 74, 60][i], gain: 0.7 })
  }

  // The badges: pale until they are earned.
  at += 3.3
  page = go(1, 0, at)
  const kept = words(page, 'Badges, earned once and kept.', 112, { x: 120, y: 150, ...big })
  rise(film, kept.all, at)
  for (let i = 0; i < 15; i++) {
    // The ones that were earned stand in the first row.
    const which = [0, 1, 2, 3, 4, 5, 7, 8, 6, 9, 10, 11, 12, 13, 14][i] ?? 0
    const [c, r] = [which % 3, Math.floor(which / 3)]
    const place = { x: 72 + (i % 8) * 224, y: 430 + Math.floor(i / 8) * 224 }
    const holder = el(page, '', { ...place, w: 208, h: 208, r: 38, overflow: 'hidden' })
    const spot: Box = [15.7 + 122.9 * c, 78.7 + 122.05 * r, 112.8, 111.8]
    const badge = cut(holder, 'block-badges', spot, { x: 0, y: 0, scale: 208 / 111.8, r: 0 })
    badge.style.borderRadius = '38px'
    const earned = i < 8
    const from = at + (earned ? 0.5 + i * 0.16 : i * 0.03)
    tl.fromTo(holder, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, from)
    if (earned) cue(from, 'pop', { note: 57 + i * 2, gain: 0.8 })
  }
  review(film, go(1, 0, at + 4), at + 4)
}

/** The bars of a real chart grow out of its line, one after the other. */
function bars(
  film: Film,
  parent: Element,
  name: string,
  [x, y, w, h]: Box,
  n: number,
  at: number,
  to: { x: number; y: number; scale: number },
) {
  for (let i = 0; i < n; i++) {
    const part = cut(parent, name, [x + (w / n) * i, y, w / n, h], {
      ...{ x: to.x + (w / n) * i * to.scale, y: to.y, scale: to.scale, r: 0 },
    })
    const from = at + 0.1 + (i / n) * 0.45
    film.tl.fromTo(part, { clipPath: OUT }, { clipPath: ALL, duration: 0.6, ease: 'out' }, from)
    if (n < 12 || i % 2 === 0) film.cue(from + 0.1, 'tick', { note: 57 + i * 2, gain: 0.5 })
  }
}

/** The week in review, on the phone and then as a wall of its own. */
function review(film: Film, page: HTMLElement, s: number) {
  const { tl, cue } = film
  const phone = phoneOn(film, page, { x: 1150, y: 130, w: 580, at: s })
  phone.show('review-card', 0)
  const left = { x: 120, y: 330, size: 140 }
  let t = say(film, page, 'Once a week,|a short look|back.', s + 0.1, { ...left, until: s + 3.2 })
  phone.lift([16, 192, 358, 88], s + 1.1, s + 2.1, { by: 1.2, dx: -40, r: 22 })
  phone.tap([40, 200, 160, 70], s + 2.2)
  phone.show('review-open', s + 2.4, 'push')

  // Its towers leave the phone and stand in the whole picture.
  const FALL = t - 0.25
  tl.to(phone.box, { x: 900, rotate: 8, duration: 0.6, ease: 'power2.in' }, t - 0.6)
  const towers: HTMLElement[] = []
  const counts = [8, 7, 7, 6, 4, 5, 5]
  const by = 2.75
  for (const [i, high] of counts.entries()) {
    const tower = el(page, '', { inset: '0' })
    towers.push(tower)

    for (let j = 0; j < high; j++) {
      // From the bottom up. Eight lie closer together than seven.
      const step = high === 8 ? 26.85 : 30
      const y = 505 - (j + 1) * step + (step - (high === 8 ? 25 : 28.2))
      const block = cut(tower, 'review-open', [16 + 52 * i, y, 46, step - 1.8], {
        ...{ x: 850 + 52 * i * by, y: 40 + (y - 272) * by + 110, scale: by, r: 7 },
      })
      const from = FALL + j * 0.13 + i * 0.045
      tl.fromTo(block, { y: -1100 }, { y: 0, duration: 0.5, ease: 'power2.in' }, from)
      if (i === 0 || (i === 3 && j < 6)) cue(from + 0.48, 'thud', { gain: 0.22 })
      if (i === 5) cue(from + 0.48, 'tick', { note: 57 + j * 3, gain: 0.5 })
    }

    const letter = cut(page, 'review-open', [16 + 52 * i, 514, 46, 24], {
      ...{ x: 850 + 52 * i * by, y: 40 + (514 - 272) * by + 110, scale: by, r: 0 },
    })
    tl.fromTo(letter, { opacity: 0 }, { opacity: 1, duration: 0.3 }, FALL + 0.3)
  }
  const number = el(page, '', { x: 112, y: 250, w: 700, fontSize: '360px', fontWeight: '800' })
  number.style.letterSpacing = '-0.07em'
  count(film, number, 0, 42, FALL + 0.3, 1.2)
  tl.fromTo(number, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, FALL + 0.2)
  t = say(film, page, 'done this week.', FALL + 0.5, {
    x: 124,
    y: 620,
    size: 92,
    until: FALL + 3.1,
  })
  t = say(film, page, 'It never lists|what you missed.', t, {
    x: 124,
    y: 620,
    size: 92,
    until: t + 3,
  })
  // Once more through the week.
  for (const [i, tower] of towers.entries()) {
    const from = t + 0.15 + i * 0.09
    tl.to(tower, { y: -34, duration: 0.16, ease: 'power2.out' }, from)
    tl.to(tower, { y: 0, duration: 0.4, ease: 'pop' }, from + 0.16)
    cue(from, 'pop', { note: 57 + i * 3, gain: 0.6 })
  }
  say(film, page, 'No scores. Only|what you did.', t, { x: 124, y: 620, size: 92, until: null })
}
