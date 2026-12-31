import { el, type Film } from '../kit'
import { cut } from '../photo'
import { chapter, count, heading, INTRO, phoneOn, say } from './kit'

export const duration = 47.5
type Box = [x: number, y: number, w: number, h: number]
const OUT = 'inset(100% 0% 0% 0%)'
const AWAY = 'inset(0% 100% 0% 0%)'
const ALL = 'inset(0% 0% 0% 0%)'

/** Photographs are black on white. On a colour the white goes, and on near-black they are turned round, as the dark theme is. */
const onColour = (node: HTMLElement) => {
  node.style.mixBlendMode = 'multiply'
}
const onDark = (node: HTMLElement) => {
  Object.assign(node.style, { mixBlendMode: 'screen', filter: 'invert(1) hue-rotate(180deg)' })
}
const [INK, PAPER] = ['#17161f', '#f4f3f8']

/** One long wall of the app's own charts. The camera goes from one question to the next, and each one draws its answer. */
export function build(film: Film) {
  const { tl, cue, W, H } = film
  const box = chapter(film, 15, duration, [1330, 300])
  const world = el(box, '', { inset: '0' })
  let [col, row] = [0, 0]
  /** The next picture lies beside, under or over this one, and the camera goes there. */
  const go = (right: number, down: number, at: number, colour: string, head = INK) => {
    col += right
    row += down
    tl.to(world, { x: -col * W, y: -row * H, duration: 0.85, ease: 'glide' }, at - 0.45)
    cue(at - 0.45, 'whoosh', { long: 0.8, gain: 0.45, pan: right * 0.5 })
    heading(film, 1, at - 0.05, head)
    return el(world, '', {
      x: col * W,
      y: row * H,
      w: W,
      h: H,
      background: colour,
      overflow: 'hidden',
    })
  }

  // How much got done: a week, a month, a year.
  let at = INTRO + 0.15
  let page = el(world, '', { inset: '0', background: '#dbe3f7' })
  say(film, page, 'How much|got done?', at, { x: 90, y: 200, size: 116, until: null })
  const by = 3.35
  for (const [i, [unit, top]] of (
    [
      ['week', 372],
      ['month', 372],
      ['year', 356],
    ] as const
  ).entries()) {
    const name = `progress-${unit}-long`
    const from = at + 0.2 + i * 2.05
    const group = el(page, '', { inset: '0' })
    onColour(group)
    cut(group, name, [16, 96, 358, 52], { x: 655, y: 130, scale: by, r: 14 })
    cut(group, name, [16, 293, 120, 40], { x: 84, y: 520, scale: 4.6, r: 0 })
    if (unit !== 'year') cut(group, name, [16, 333, 262, 24], { x: 90, y: 730, scale: 2.05, r: 0 })
    tl.fromTo(group, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, from)
    if (i < 2) tl.to(group, { opacity: 0, duration: 0.12, ease: 'none' }, from + 2.05)
    const n = { week: 7, month: 5, year: 12 }[unit]
    const to = { x: 655, y: 385 + (top - 372) * by, scale: by }
    bars(film, group, name, [16, top, 358, 556 - top], n, from, to)
  }

  // The year, as one long row. An edge goes through it, and behind it is one habit alone.
  at += 6.8
  page = go(1, 0, at, '#121118', PAPER)
  const one = el(page, '', { inset: '0', background: '#ffc93a' })
  const EDGE = at + 2.75
  tl.fromTo(one, { clipPath: AWAY }, { clipPath: ALL, duration: 1.4, ease: 'none' }, EDGE)
  heading(film, 1, EDGE + 0.2, INK)
  cue(EDGE, 'rise', { long: 1.4, gain: 0.5 })
  const words1 = { x: 120, y: 190, size: 130, until: null }
  say(film, page, 'Which days were full?', at, { ...words1, color: PAPER })
  say(film, one, 'And for one habit?', at, words1)
  page.append(one)
  el(one, '', { x: 36, y: 410, w: 1848, h: 354, r: 56, background: '#fff' })
  const halves: Box[] = [
    [14, 134, 362, 120],
    [14, 261, 362, 120],
  ]
  for (const [i, half] of halves.entries()) {
    const place = { x: 60 + i * 905, y: 440, scale: 2.5, r: 0 }
    const [all, habit] = [
      cut(page, 'block-year', half, place),
      cut(one, 'block-year-habit', half, place),
    ]
    page.insertBefore(all, one)
    onDark(all)
    // The two halves are one row here, so July is named once.
    if (!i)
      for (const part of [all, habit])
        el(part, '', { x: 340 * 2.5, w: 60, h: 44, background: '#fff' })
    const from = at - 0.1 + i * 0.62
    tl.fromTo(all, { clipPath: AWAY }, { clipPath: ALL, duration: 0.62, ease: 'none' }, from)
  }
  cue(at - 0.1, 'rise', { long: 1.3, gain: 0.5 })
  cut(one, 'block-year-habit', [16, 76, 207, 44], { x: 120, y: 826, scale: 2.9, r: 14 })

  // How steady each habit is.
  at += 6
  page = go(0, 1, at, '#1f4fd0', PAPER)
  say(film, page, 'How steady is each habit?', at, {
    x: 90,
    y: 170,
    size: 120,
    until: null,
    color: '#fff',
  })
  for (let i = 0; i < 6; i++) {
    const place = { x: 60 + (i % 2) * 910, y: 350 + Math.floor(i / 2) * 226 }
    const card = el(page, '', {
      ...place,
      w: 890,
      h: 206,
      r: 40,
      background: '#fff',
      overflow: 'hidden',
    })
    const line = cut(card, 'block-habits', [14, 100 + i * 88.7, 362, 74], {
      x: 18,
      y: 16,
      scale: 2.36,
      r: 0,
    })
    const from = at - 0.25 + i * 0.1
    tl.fromTo(card, { y: 800 }, { y: 0, duration: 0.55 }, from)
    const lid = el(line, '', { x: 125, y: 73, w: 632, h: 38, background: '#fff' })
    const full = { scaleX: 1, transformOrigin: '100% 50%' }
    tl.fromTo(lid, full, { scaleX: 0, duration: 0.9, ease: 'power2.out' }, from + 0.45)
    cue(from + 0.5, 'tick', { note: 60 + i * 2, gain: 0.5 })
  }

  // How far the goals moved: each on its own colour.
  at += 3.7
  page = go(-1, 0, at, '#fff')
  say(film, page, 'How far did the goals move?', at, { x: 90, y: 150, size: 116, until: null })
  for (const [i, tint] of ['#e4f7ee', '#e2f3fa', '#fde6e3', '#e4f7ee'].entries()) {
    const place = { x: (i % 2) * 960, y: 300 + Math.floor(i / 2) * 390 }
    const part = el(page, '', { ...place, w: 960, h: 390, background: tint })
    const from = at - 0.3 + i * 0.12
    tl.fromTo(part, { x: i % 2 ? 960 : -960 }, { x: 0, duration: 0.6 }, from)
    const at2 = { x: 50, scale: 2.36, r: 0 }
    const name = cut(part, 'block-goals', [14, 82 + i * 184, 366, 72], { ...at2, y: 34 })
    const line = cut(part, 'block-goals', [14, 180 + i * 184, 366, 58], { ...at2, y: 224 })
    for (const piece of [name, line]) onColour(piece)
    const draw = { clipPath: ALL, duration: 1.3, ease: 'power1.inOut' }
    tl.fromTo(line, { clipPath: AWAY }, draw, from + 0.4)
  }
  cue(at + 0.35, 'rise', { long: 1.4, gain: 0.5 })

  // The tasks, and the faces of the evenings.
  at += 3.7
  page = go(0, 1, at, '#edecef')
  say(film, page, 'How many tasks,', at, { x: 90, y: 170, size: 112, until: null })
  const tasks = el(page, '', { inset: '0' })
  onColour(tasks)
  bars(film, tasks, 'block-tasks', [16, 82, 358, 182], 5, at - 0.15, { x: 80, y: 340, scale: 2.3 })
  for (const [i, x] of [15.7, 138.6, 261.4].entries()) {
    const place = { x: 80 + i * 283, y: 815, scale: 2.3, r: 16 }
    const part = cut(page, 'block-tasks', [x, 281, 112, 75], place)
    tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, at + 0.8 + i * 0.14)
    cue(at + 0.82 + i * 0.14, 'pop', { note: 57 + i * 5, gain: 0.6 })
  }
  const evening = el(page, '', { x: 980, y: 0, w: 940, h: H, background: '#49b6e0' })
  tl.fromTo(evening, { x: 940 }, { x: 0, duration: 0.6, ease: 'glide' }, at + 1.45)
  cue(at + 1.45, 'whoosh', { long: 0.5, gain: 0.4 })
  say(film, evening, 'and how it felt?', at + 1.7, { x: 70, y: 170, size: 112, until: null })
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 7; i++) {
      const holder = el(evening, '', { x: 70 + i * 116, y: 350 + j * 116, w: 106, h: 106, r: 32 })
      Object.assign(holder.style, { background: '#fff', overflow: 'hidden' })
      cut(holder, 'block-mood', [15 + 52.05 * i, 138 + 52 * j, 50, 50], {
        x: 0,
        y: 0,
        scale: 2.12,
        r: 16,
      })
      // Only the days there are.
      if ((!j && !i) || (j === 4 && i > 3)) holder.style.display = 'none'
      const n = j * 7 + i
      if (n === 5 || n === 18 || n > 22) onColour(holder)
      const from = at + 1.8 + (i + j * 7) * 0.035
      const pop = { scale: 1, rotate: 0, duration: 0.35, ease: 'pop' }
      tl.fromTo(holder, { scale: 0, rotate: -30 }, pop, from)
      if ((i + j) % 3 === 0 && j < 4)
        cue(from, 'tick', { note: 62 + ((i + j * 3) % 6) * 2, gain: 0.4 })
    }

  // Where it went, by part of life.
  at += 4.4
  page = go(1, 0, at, '#121118', PAPER)
  say(film, page, 'Where|did it all|go?', at, {
    x: 110,
    y: 330,
    size: 150,
    until: null,
    color: PAPER,
  })
  const walls: Box[] = [
    [15.5, 75, 142, 182.5],
    [161, 75, 107, 162],
    [272, 75, 102.5, 162],
    [15.5, 262, 142, 133],
    [161, 241.5, 97, 153.5],
    [262, 241.5, 112, 153.5],
  ]
  for (const [i, spot] of walls.entries()) {
    const [sx, sy, sw, sh] = spot
    const part = cut(page, 'block-areas', [sx + 1, sy + 1, sw - 2, sh - 2], {
      ...{ x: 850 + (spot[0] - 15) * 2.8, y: 125 + (spot[1] - 75) * 2.8, scale: 2.8, r: 22 },
    })
    const from = at - 0.15 + i * 0.13
    tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, from)
    cue(from + 0.02, 'pop', { note: [69, 57, 67, 60, 74, 60][i], gain: 0.7 })
  }

  // The badges: along the ones that were earned, and back to see them all.
  at += 3.3
  page = go(1, 0, at, '#e4e3ea')
  say(film, page, 'Badges, earned once and kept.', at, { x: 90, y: 160, size: 116, until: null })
  const board = el(page, '', { x: 0, y: 0, w: 2000, h: 460, transformOrigin: '0% 0%' })
  const size = 208
  for (let i = 0; i < 15; i++) {
    // The ones that were earned stand in the first row.
    const which = [0, 1, 2, 3, 4, 5, 7, 8, 6, 9, 10, 11, 12, 13, 14][i] ?? 0
    const [c, r] = [which % 3, Math.floor(which / 3)]
    const place = { x: (i % 8) * 224, y: Math.floor(i / 8) * 224 }
    const holder = el(board, '', { ...place, w: size, h: size, r: 38, overflow: 'hidden' })
    const spot: Box = [15.7 + 122.9 * c, 78.7 + 122.05 * r, 112.8, 111.8]
    cut(holder, 'block-badges', spot, { x: 0, y: 0, scale: size / 111.8, r: 0 })
    const earned = i < 8
    const from = at + (earned ? i * 0.3 - 0.3 : i * 0.03 - 0.3)
    tl.fromTo(holder, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, from)
    if (earned) cue(from, 'pop', { note: 57 + i * 2, gain: 0.8 })
  }
  const close = 2.1
  tl.set(board, { x: 90, y: 400, scale: close }, 0)
  tl.to(board, { x: 1860 - 1776 * close, duration: 2.5, ease: 'sine.inOut' }, at + 0.3)
  tl.to(board, { x: 72, y: 430, scale: 1, duration: 0.8, ease: 'glide' }, at + 2.95)
  at += 4.7
  review(film, go(1, 0, at, '#dbe3f7'), at)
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
    onColour(letter)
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
