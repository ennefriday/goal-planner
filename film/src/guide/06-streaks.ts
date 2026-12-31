import {
  between,
  door,
  el,
  type Film,
  icon,
  leave,
  mix,
  NOTE,
  rise,
  scene,
  tap,
  words,
} from '../kit'
import { cut } from '../photo'
import { chapter, count, heading, INTRO, say } from './kit'

export const duration = 50.8
const [W, H] = [1920, 1080]
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CREAM = '#fff6df'
const heavy = { fontWeight: '800', letterSpacing: '-0.06em' }
type Spot = [x: number, y: number]

/** Drawn, not photographed: what counts for a streak, what doesn't, and what a miss does. */
export function build(film: Film) {
  const { tl, cue, stage } = film
  const box = chapter(film, 6, duration, [1130, 286])
  const first = el(box, '', { inset: '0', background: CREAM })

  /** The square of one day: pale, and full of colour with a tick once it is done. */
  const day = (parent: Element, x: number, y: number, u: number, name = '', open = CREAM) => {
    const whole = el(parent, '', { x, y, w: u, h: u })
    const tile = el(whole, 'tile', { x: 0, y: 0, w: u, h: u, r: u * 0.17, background: open })
    tile.dataset.area = 'education'
    const solid = el(tile, 'solid')
    const on = el(tile, 'on')
    const tick = icon(on, 'check', u * 0.44, { x: u * 0.28, y: u * 0.28, strokeWidth: '2.8' })
    if (name) words(whole, name, Math.min(48, u * 0.26), { y: u + 16, w: u, align: 'center' })
    return {
      ...{ whole, tile },
      fill(at: number, note = NOTE.education, quiet = false) {
        tl.to([solid, on], { opacity: 1, duration: 0.16, ease: 'none' }, at)
        tl.fromTo(tick, { scale: 0.3 }, { scale: 1, duration: 0.42, ease: 'pop' }, at)
        tl.to(tile, { scale: 0.93, duration: 0.08, ease: 'power2.out' }, at - 0.07)
        tl.to(tile, { scale: 1, duration: 0.42, ease: 'pop' }, at + 0.02)
        if (!quiet) cue(at, 'pop', { note, gain: 0.8 })
      },
    }
  }
  /** The flame and its number, which rolls each time it changes. */
  const streak = (
    parent: Element,
    [x, y, size]: [number, number, number],
    from: number,
    until: number,
    steps: [at: number, value: number][],
  ) => {
    const flame = icon(parent, 'flame', size * 0.62, { x, y: y + size * 0.2, strokeWidth: '2.2' })
    tl.fromTo(flame, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, from)
    tl.to(flame, { scale: 0, duration: 0.25, ease: 'power2.in' }, until - 0.3)
    for (const [i, [at, value]] of steps.entries()) {
      const next = steps[i + 1]?.[0]
      const { all } = words(parent, `${value}`, size, { x: x + size * 0.7, y, ...heavy })
      rise(film, all, at + 0.04, { duration: 0.4 })
      leave(film, all, next === undefined ? until - 0.35 : next - 0.15)
      if (i > 0) {
        tl.to(flame, { scale: 1.2, rotate: -8, duration: 0.12, ease: 'power2.out' }, at)
        tl.to(flame, { scale: 1, rotate: 0, duration: 0.4, ease: 'pop' }, at + 0.12)
      }
    }
  }
  /** A new ground, that opens out of a place. */
  const ground = (at: number, until: number, from: Spot, colour?: string, size = 200) => {
    const next = door(film, colour ? null : 'education', at, until, from, size)
    if (colour) next.style.background = colour
    return next
  }

  // Three weeks on one long strip. First each day counts, then only some do, then one is missed.
  const [u, gap] = [226, 26]
  const left = (W - 7 * u - 6 * gap) / 2
  const ROW = 700
  const wide = 7 * (u + gap)
  const A = INTRO + 0.75
  const [pa, pb, pc] = [0.46, 0.5, 0.55]
  const WHOLE = A + 6 * pa + 0.55
  const B = WHOLE + 1.75
  const C = B + 1.3 + 7 * pb + 0.35
  const MISS = C + 0.45 + 5 * pc
  const D = MISS + 5
  const [second, third] = [B + 1.3, C + 0.45]
  const starts = [A, second, third]
  const when = (i: number) =>
    (starts[Math.floor(i / 7)] ?? 0) + (i % 7) * ([pa, pb, pc][Math.floor(i / 7)] ?? 0)
  const isPlanned = (i: number) => i < 7 || [0, 2, 4].includes(i % 7)

  const front = scene(film, 0, D + 0.8)
  front.style.zIndex = '4'
  const card = el(front, '', { x: 40, y: 642, w: W - 80, h: 398, r: 64, background: '#fff' })
  card.style.overflow = 'hidden'
  const strip = el(card, '', { x: left - 40, y: ROW - 642 })
  const early: [number, number][] = [[A - 0.45, 0]]
  const later: [number, number][] = [[B + 0.35, 0]]
  for (let i = 0; i < 21; i++) {
    const { tile, fill } = day(strip, i * (u + gap), 0, u, WEEK[i % 7])
    if (!isPlanned(i)) {
      // As in the app: only a dot.
      const dot = B + 0.7 + (i % 7) * 0.05
      tl.to(tile, { scale: 0.11, borderRadius: u, background: '#8c8a9b', duration: 0.35 }, dot)
      if (i < 14) cue(dot, 'tick', { note: 57, gain: 0.5 })
    } else if (i !== 18) {
      const steps = i < 7 ? early : later
      const at = when(i) + 0.2
      fill(at, [62, 64, 67, 69, 72, 74, 76][(steps.length - 1) % 7])
      steps.push([at, steps.length])
    } else {
      tl.to(tile, { scale: 0.84, duration: 0.14, ease: 'power2.out' }, MISS)
      tl.to(tile, { scale: 1, duration: 0.5, ease: 'pop' }, MISS + 0.14)
    }
  }
  tl.fromTo(card, { y: 520 }, { y: 0, duration: 0.7 }, INTRO)
  // A whole week makes room for its number.
  tl.to(card, { y: 520, duration: 0.45, ease: 'power2.in' }, WHOLE - 0.1)
  tl.set(strip, { x: -wide }, B - 0.2)
  tl.to(card, { y: 0, duration: 0.6 }, B - 0.1)
  tl.to(strip, { x: -2 * wide, duration: 0.75, ease: 'glide' }, C - 0.3)
  tl.to(card, { y: 520, duration: 0.45, ease: 'power2.in' }, D - 0.2)
  for (const at of [INTRO, B - 0.1, C - 0.3]) cue(at, 'whoosh', { long: 0.6, gain: 0.5 })

  // The day that it is, going from one to the next.
  const now = el(front, '', { x: 0, y: 0, w: 190, h: 84, r: 26, background: '#17161f' })
  words(now, 'Today', 48, { w: 190, y: 16, align: 'center', color: '#fff' })
  film.onFrame.push((time) => {
    let at = 0
    for (let i = 1; i < 21; i++) at += between(time, when(i) - 0.16, when(i) + 0.14)
    const week = (time > B - 0.2 ? 1 : 0) + between(time, C - 0.3, C + 0.45)
    const hop = Math.sin((at % 1) * Math.PI) * 46
    const shown =
      between(time, A - 0.35, A) -
      between(time, WHOLE - 0.15, WHOLE) +
      between(time, second - 0.35, second) -
      between(time, C - 0.35, C - 0.15) +
      between(time, third - 0.35, third) -
      between(time, MISS + 0.3, MISS + 0.5)
    const x = left + at * (u + gap) - week * wide + u / 2 - 95
    now.style.opacity = `${shown}`
    now.style.transform = `translate(${x}px, ${ROW - 104 - hop}px) scale(${mix(0.5, 1, shown)})`
  })

  const text = { x: 100, y: 170, size: 140 }
  const place: [number, number, number] = [1130, 80, 470]
  streak(first, place, A - 0.5, WHOLE + 0.3, early)
  say(film, first, 'Do it on its day,|and it grows.', INTRO + 0.4, { ...text, until: WHOLE + 0.2 })

  // Seven in a row: the number is the picture.
  const last: Spot = [left + 6 * (u + gap) + u / 2, ROW + u / 2]
  const yellow = ground(WHOLE - 0.05, MISS + 1, last, undefined, 220)
  heading(film, 0, WHOLE)
  stage.querySelector('.head')?.classList.remove('head')
  const seven = el(yellow, '', { inset: '0' })
  const flame = icon(seven, 'flame', 700, { x: 380, y: 180, strokeWidth: '2.1' })
  tl.fromTo(
    flame,
    { scale: 0.2, rotate: -20 },
    { scale: 1, rotate: 0, duration: 0.6, ease: 'pop' },
    WHOLE + 0.15,
  )
  rise(film, words(seven, '7', 1080, { x: 1010, y: -20, ...heavy }).all, WHOLE + 0.2, {
    duration: 0.7,
  })
  tl.to(seven, { scale: 1.05, duration: 1.3, ease: 'none' }, WHOLE + 0.4)
  tl.to(seven, { y: -H, duration: 0.45, ease: 'power2.in' }, B - 0.3)
  cue(WHOLE + 0.2, 'thud')
  cue(WHOLE + 0.3, 'shine')

  streak(yellow, place, B + 0.3, MISS + 1.2, later)
  say(film, yellow, 'Days that aren’t|planned do|nothing.', B + 0.3, {
    ...text,
    y: 120,
    until: C + 0.9,
  })

  // One is missed: it gets dark, and the number falls.
  const missed: Spot = [left + 4 * (u + gap) + u / 2, ROW + u / 2]
  const dark = ground(MISS + 0.05, D + 1, missed, '#121118', 220)
  dark.style.color = '#f4f3f8'
  const [nx, ny, size] = place
  const falling = words(dark, '5', size, { x: nx + size * 0.7, y: ny, ...heavy })
  const cold = icon(dark, 'flame', size * 0.62, { x: nx, y: ny + size * 0.2, strokeWidth: '2.2' })
  tl.to(
    falling.box,
    { rotate: 13, duration: 0.22, ease: 'power1.in', transformOrigin: '20% 85%' },
    MISS + 0.5,
  )
  tl.to(falling.box, { y: 1200, rotate: 70, duration: 0.7, ease: 'power2.in' }, MISS + 0.72)
  tl.to(cold, { scale: 0.86, opacity: 0.45, duration: 0.4 }, MISS + 0.6)
  cue(MISS + 0.05, 'thud', { gain: 0.9 })
  cue(MISS + 0.75, 'whoosh', { long: 0.7, gain: 0.7 })
  cue(MISS + 1.35, 'thud', { gain: 0.6 })
  const nil = words(dark, '0', size, { x: nx + size * 0.7, y: ny, ...heavy })
  rise(film, nil.all, MISS + 1.3, { duration: 0.5 })
  const KEEP = MISS + 2.55
  say(film, dark, 'A miss starts|it again.', MISS + 0.35, { ...text, until: KEEP })
  // The best one isn't lost.
  say(film, dark, 'Your best one|stays.', KEEP, { ...text, until: D })
  const [bx, by, bw] = [1400, 80, 440]
  tl.to(cold, { scale: 0, duration: 0.2, ease: 'power2.in' }, KEEP - 0.1)
  tl.to(nil.box, { x: -400, duration: 0.5, ease: 'glide' }, KEEP - 0.1)
  const best = el(dark, 'tile', {
    x: bx,
    y: by,
    w: bw,
    h: bw + 60,
    r: 80,
    background: 'var(--area)',
  })
  best.dataset.area = 'education'
  best.style.color = 'var(--on-area)'
  words(best, 'Best', 84, { w: bw, y: 44, align: 'center' })
  words(best, '5', 360, { w: bw, y: 90, align: 'center', ...heavy })
  tl.fromTo(
    best,
    { y: 1100, rotate: 14 },
    { y: 0, rotate: 0, duration: 0.65, ease: 'pop' },
    KEEP + 0.1,
  )
  cue(KEEP + 0.3, 'pop', { note: NOTE.education, gain: 1.1 })
  cue(KEEP + 0.4, 'shine', { gain: 0.6 })

  // Three times a week: whole weeks count.
  const weeks = ground(D - 0.05, duration + 1, [bx + bw / 2, by + bw / 2], undefined, 400)
  const MONTHS = D + 4.7
  const E = MONTHS + 2.7
  const [v, g] = [140, 14]
  const [gx, gy] = [100, 330]
  const page = scene(film, D, E + 0.5)
  page.style.zIndex = '4'
  const calendar = el(page, '', { x: gx, y: gy, w: 7 * v + 6 * g + 80, h: 4 * v + 3 * g + 80 })
  Object.assign(calendar.style, { background: '#fff', borderRadius: '60px' })
  tl.fromTo(calendar, { y: H, rotate: 5 }, { y: 0, rotate: 0, duration: 0.65 }, D + 0.25)
  const picks = [
    [0, 3, 5],
    [1, 2, 6],
    [0, 2, 4],
    [1, 4, 5],
  ]
  say(film, weeks, '3 times a week? Then weeks count.', D + 0.3, {
    ...{ x: 100, y: 120, size: 122, until: MONTHS + 0.1 },
  })
  const sums: [number, number][] = [[D + 0.6, 0]]
  for (let r = 0; r < 4; r++) {
    const row = el(calendar, '', { x: 40, y: 40 + r * (v + g), w: 7 * v + 6 * g, h: v })
    const from = D + 1.05 + r * 0.8
    for (let c = 0; c < 7; c++) {
      const { fill } = day(row, c * (v + g), 0, v)
      const n = picks[r]?.indexOf(c) ?? -1
      if (n >= 0) fill(from + n * 0.16, 62 + n * 3 + r * 2)
    }
    const done = from + 0.5
    tl.to(row, { scale: 1.035, duration: 0.12, ease: 'power2.out' }, done)
    tl.to(row, { scale: 1, duration: 0.4, ease: 'pop' }, done + 0.12)
    sums.push([done, r + 1])
    cue(done, 'tick', { note: 72 + r * 2, gain: 0.7 })
  }
  streak(weeks, [1230, 400, 470], D + 0.5, MONTHS + 0.1, sums)

  // Four weeks become the first of three months.
  const months = ground(MONTHS, duration + 1, [gx + 570, gy + 340], CREAM, 400)
  const [m, mg] = [540, 40]
  const mx = (W - 3 * m - 2 * mg) / 2
  tl.to(
    calendar,
    {
      ...{ x: mx + 50 - gx, y: 440 - gy, scale: 0.39, transformOrigin: '0% 0%' },
      ...{ duration: 0.6, ease: 'glide' },
    },
    MONTHS + 0.05,
  )
  say(film, months, 'Months do, too.', MONTHS + 0.4, {
    ...{ x: 0, y: 130, w: W, align: 'center', size: 190, until: E + 0.1 },
  })
  for (const [i, name] of ['October', 'November', 'December'].entries()) {
    const month = el(months, 'tile', { x: mx + i * (m + mg), y: 420, w: m, h: 560, r: 84 })
    Object.assign(month.style, { background: '#fff' })
    month.dataset.area = 'education'
    const solid = el(month, 'solid')
    const faces = [el(month, ''), el(month, 'on')]
    for (const face of faces) {
      face.style.inset = '0'
      words(face, name, 82, { x: 54, y: 424, fontWeight: '800' })
    }
    icon(faces[1] ?? month, 'check', 210, { x: 276, y: 54, strokeWidth: '2.6' })
    tl.fromTo(month, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, MONTHS + 0.3 + i * 0.1)
    const full = MONTHS + 0.95 + i * 0.34
    tl.to([solid, faces[1] ?? solid], { opacity: 1, duration: 0.18, ease: 'none' }, full)
    if (i === 0) tl.to(calendar, { opacity: 0, duration: 0.18, ease: 'none' }, full)
    cue(full, 'pop', { note: 67 + i * 5 })
  }

  // A pause: the colour goes, the number waits.
  const F = E + 4.6
  const rest = ground(E, F + 0.8, [mx + 2 * (m + mg) + m / 2, 700], undefined, 400)
  const grey = el(rest, '', { inset: '0', background: '#d9d7e0', opacity: '0' })
  const [pu, pg] = [178, 20]
  const px = (W - 80 - 9 * pu - 8 * pg) / 2
  const lane = el(rest, '', { x: 40, y: 700, w: W - 80, h: 340, r: 64, background: '#fff' })
  tl.fromTo(lane, { y: 460 }, { y: 0, duration: 0.6 }, E + 0.25)
  const runs: [number, number][] = [[E + 0.35, 7]]
  const step = 0.33
  const go = E + 0.95
  for (let i = 0; i < 9; i++) {
    const { tile, fill } = day(lane, px + i * (pu + pg), 44, pu, WEEK[i % 7])
    const at = go + i * step
    if (i >= 3 && i <= 5) {
      const still = el(tile, '', { inset: '0', background: '#d9d7e0', opacity: '0' })
      icon(still, 'pause', pu * 0.4, { x: pu * 0.3, y: pu * 0.3, color: '#5d5b6b' })
      tl.to(still, { opacity: 1, duration: 0.2, ease: 'none' }, at)
      cue(at, 'tick', { note: 55, gain: 0.7 })
    } else {
      const n = i < 3 ? i : i - 3
      fill(at, 64 + n * 2)
      runs.push([at, 8 + n])
    }
  }
  tl.to(grey, { opacity: 1, duration: 0.25, ease: 'none' }, go + 3 * step - 0.05)
  tl.to(grey, { opacity: 0, duration: 0.25, ease: 'none' }, go + 6 * step - 0.05)
  streak(rest, [1000, 90, 520], E + 0.3, F + 0.1, runs)
  say(film, rest, 'A pause|protects it.', E + 0.3, { x: 100, y: 200, size: 158, until: F + 0.1 })

  // Ticked later: today and the two days before.
  const K = F + 3.9
  const late = ground(F, K + 0.8, [40 + px + 8 * (pu + pg) + 89, 834], CREAM, 178)
  const [lu, lg] = [326, 34]
  const lx = (W - 5 * lu - 4 * lg) / 2
  const ly = 480
  for (const [i, name] of ['Sat', 'Sun', 'Mon', 'Tue', 'Today'].entries()) {
    const x = lx + i * (lu + lg)
    const { whole, fill } = day(late, x, ly, lu, '', '#fff')
    words(late, name, 64, { x, y: ly + lu + 36, w: lu, align: 'center' })
    tl.fromTo(whole, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, F + 0.2 + i * 0.04)
    if (i !== 3) fill(F + 0.4 + i * 0.04, 60 + i * 2, i % 2 === 1)
    else fill(F + 2.2, NOTE.education + 5)
    if (i < 2) {
      const shut = el(late, '', { x: x + lu - 84, y: ly - 34, w: 120, h: 120, r: 38 })
      shut.style.background = '#17161f'
      icon(shut, 'lock', 62, { x: 29, y: 28, color: '#fff' })
      tl.fromTo(shut, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, F + 0.85 + i * 0.1)
      cue(F + 0.85 + i * 0.1, 'tick', { note: 57, gain: 0.6 })
    } else {
      const ring = el(late, '', { x: x - 14, y: ly - 14, w: lu + 28, h: lu + 28, r: 68 })
      ring.style.border = '9px solid var(--ink)'
      tl.fromTo(
        ring,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 0.35 },
        F + 1.15 + i * 0.08,
      )
    }
  }
  const hole: Spot = [lx + 3 * (lu + lg) + lu / 2, ly + lu / 2]
  tap(film, late, ...hole, F + 2.2, 130)
  say(film, late, 'Forgot to tick? You have two days.', F + 0.2, {
    ...{ x: 0, y: 190, w: W, align: 'center', size: 124, until: K + 0.1 },
  })

  // Consistency.
  const BADGE = K + 5
  const often = ground(K, BADGE + 0.8, hole, undefined, lu)
  const [cu, cg] = [158, 14]
  const cx = (W - 10 * cu - 9 * cg) / 2
  const gone = [4, 11, 12, 19, 26]
  const month = el(often, '', {
    x: cx - 36,
    y: 470,
    w: 10 * cu + 9 * cg + 72,
    h: 3 * cu + 2 * cg + 72,
  })
  Object.assign(month.style, { background: '#fff', borderRadius: '56px' })
  tl.fromTo(month, { y: 640 }, { y: 0, duration: 0.55 }, K + 0.25)
  for (let i = 0; i < 30; i++) {
    const { fill } = day(month, 36 + (i % 10) * (cu + cg), 36 + Math.floor(i / 10) * (cu + cg), cu)
    // Not every one of them is heard.
    if (!gone.includes(i)) fill(K + 0.75 + i * 0.045, 60 + (i % 5) * 3, i % 3 > 0)
  }
  const per = words(often, '0%', 420, { x: 1020, y: 20, w: 820, align: 'right', ...heavy })
  rise(film, per.all, K + 0.4)
  const [number] = per.all
  if (number) count(film, number, 0, 83, K + 0.75, 1.5, (n) => `${Math.round(n)}%`)
  leave(film, per.all, BADGE - 0.3)
  let t = say(film, often, 'Consistency:|25 of 30 days.', K + 0.3, {
    ...{ x: 100, y: 150, size: 122, until: K + 2.7 },
  })
  say(film, often, 'One missed day|changes little.', t, {
    x: 100,
    y: 150,
    size: 122,
    until: BADGE + 0.1,
  })

  // Thirty days in a row are worth a badge: the app's own card, and the ones that can be had.
  const prize = ground(BADGE, duration + 1, [W / 2, 730], '#e0dcec', 400)
  const by4 = 4.3
  const news = cut(prize, 'streak-mark', 'card', {
    x: (W - 358 * by4) / 2,
    y: 125,
    scale: by4,
    r: 22,
  })
  tl.fromTo(
    news,
    { y: H, rotate: -8 },
    { y: 0, rotate: 0, duration: 0.7, ease: 'pop' },
    BADGE + 0.25,
  )
  cue(BADGE + 0.55, 'shine')
  tl.to(news, { y: -H, rotate: 4, duration: 0.45, ease: 'power2.in' }, BADGE + 2.1)
  t = BADGE + 2.45
  const sets: [text: string, tiles: Spot[]][] = [
    [
      'A badge|for 7, 30,|100 and|365 days.',
      [
        [139, 201],
        [139, 323],
        [261, 445],
        [261, 567],
      ],
    ],
    [
      'Or for 4,|12, 26 and|52 weeks.',
      [
        [16, 323],
        [139, 445],
        [16, 567],
        [139, 567],
      ],
    ],
  ]
  for (const [n, [line, tiles]] of sets.entries()) {
    const until = n ? duration + 1 : t + 2.9
    say(film, prize, line, t + 0.05, { x: 100, y: n ? 300 : 230, size: 146, until })
    for (const [i, [sx, sy]] of tiles.entries()) {
      const s = 4.25
      const tile = cut(prize, 'block-badges', [sx, sy, 113, 113], {
        ...{ x: 890 + (i % 2) * 500, y: 46 + Math.floor(i / 2) * 500, scale: s, r: 20 },
      })
      const at = t + 0.05 + i * 0.13
      tl.fromTo(
        tile,
        { scale: 0, rotate: 12 },
        { scale: 1, rotate: 0, duration: 0.5, ease: 'pop' },
        at,
      )
      cue(at + 0.1, 'pop', { note: [62, 67, 71, 74][i] ?? 62, gain: 0.8 })
      if (!n) tl.to(tile, { scale: 0, duration: 0.2, ease: 'power2.in' }, until - 0.25 + i * 0.03)
    }
    t = until
  }
}
