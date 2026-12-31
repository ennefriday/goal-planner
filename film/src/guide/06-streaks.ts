import { between, chance, el, type Film, icon, leave, mix, NOTE, rise, tap, words } from '../kit'
import { chapter, count, INTRO, phoneOn, say } from './kit'

export const duration = 52.6
const [W, H] = [1920, 1080]
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Day {
  /** The square with its name below it. */
  whole: HTMLElement
  tile: HTMLElement
  fill: (at: number, note?: number) => void
}

/** Drawn, not photographed: what counts for a streak, what doesn't, and what a miss does. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 6, duration, [1089, 532])

  /** The square of one day: pale, and full of colour with a tick once it is done. */
  const day = (parent: Element, x: number, y: number, u: number, name = ''): Day => {
    const whole = el(parent, '', { x, y, w: u, h: u })
    const tile = el(whole, 'tile', { x: 0, y: 0, w: u, h: u, r: u * 0.16 })
    tile.dataset.area = 'education'
    const solid = el(tile, 'solid')
    const on = el(tile, 'on')
    const tick = icon(on, 'check', u * 0.42, { x: u * 0.29, y: u * 0.29, strokeWidth: '2.8' })
    if (name)
      words(whole, name, Math.min(44, u * 0.26), {
        ...{ x: 0, y: u + 18, w: u, align: 'center', color: 'var(--muted)' },
      })
    return {
      whole,
      tile,
      fill(at, note = NOTE.education) {
        tl.to([solid, on], { opacity: 1, duration: 0.16, ease: 'none' }, at)
        tl.fromTo(tick, { scale: 0.3 }, { scale: 1, duration: 0.42, ease: 'pop' }, at)
        tl.to(tile, { scale: 0.94, duration: 0.08, ease: 'power2.out' }, at - 0.07)
        tl.to(tile, { scale: 1, duration: 0.42, ease: 'pop' }, at + 0.02)
        cue(at, 'pop', { note, gain: 0.8 })
      },
    }
  }

  /** The flame and its number, which rolls each time it changes. */
  const streak = (
    [x, y, size]: [number, number, number],
    from: number,
    until: number,
    steps: [at: number, value: number][],
    unit = '',
  ) => {
    const flame = icon(box, 'flame', size * 0.62, { x, y: y + size * 0.2, strokeWidth: '2.2' })
    tl.fromTo(flame, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, from)
    tl.to(flame, { scale: 0, duration: 0.25, ease: 'power2.in' }, until - 0.3)
    for (const [i, [at, value]] of steps.entries()) {
      const next = steps[i + 1]?.[0]
      const { all } = words(box, `${value}${unit}`, size, {
        ...{ x: x + size * 0.7, y, fontWeight: '800', letterSpacing: '-0.06em' },
      })
      rise(film, all, at + 0.04, { duration: 0.4 })
      const falls = next !== undefined && (steps[i + 1]?.[1] ?? 0) < value
      const end = next === undefined ? until - 0.35 : next - 0.12
      tl.to(all, { yPercent: falls ? 118 : -118, duration: 0.22, ease: 'power2.in' }, end)
      tl.to(all, { opacity: 0, duration: 0.01, ease: 'none' }, end + 0.21)
      if (i > 0 && !falls) {
        tl.to(flame, { scale: 1.18, rotate: -7, duration: 0.12, ease: 'power2.out' }, at)
        tl.to(flame, { scale: 1, rotate: 0, duration: 0.4, ease: 'pop' }, at + 0.12)
      }
    }
    return flame
  }

  // Three weeks on one long strip. First each day counts, then only some do, then one is missed.
  const [u, gap] = [226, 26]
  const left = (W - 7 * u - 6 * gap) / 2
  const ROW = 700
  const strip = el(box, '', { x: left, y: 0 })
  const wide = 7 * (u + gap)
  const A = INTRO + 0.75
  const [pa, pb, pc] = [0.52, 0.55, 0.6]
  const B = A + 7 * pa + 1.1
  const C = B + 1.5 + 7 * pb + 0.5
  const MISS = C + 0.5 + 5 * pc
  const D = MISS + 5
  const starts = [A, B + 1.5, C + 0.5]
  const when = (i: number) =>
    (starts[Math.floor(i / 7)] ?? 0) + (i % 7) * ([pa, pb, pc][Math.floor(i / 7)] ?? 0)
  const isPlanned = (i: number) => i < 7 || [0, 2, 4].includes(i % 7)
  const steps: [number, number][] = [[A - 0.45, 0]]
  let value = 0
  for (let i = 0; i < 21; i++) {
    const { whole, tile, fill } = day(strip, i * (u + gap), ROW, u, WEEK[i % 7])
    if (i < 7)
      tl.fromTo(
        whole,
        { y: H - ROW, rotate: chance(i) * 30 - 15 },
        { y: 0, rotate: 0, duration: 0.6 },
        INTRO - 0.05 + i * 0.05,
      )
    if (i === 7) {
      steps.push([B + 0.3, 0])
      value = 0
    }
    if (!isPlanned(i)) {
      // As in the app: only a dot.
      const dot = B + 0.75 + (i % 7) * 0.05
      tl.to(tile, { scale: 0.11, borderRadius: u, background: '#8c8a9b', duration: 0.4 }, dot)
      if (i < 14) cue(dot, 'tick', { note: 57, gain: 0.5 })
    } else if (i !== 18) {
      const at = when(i) + 0.2
      fill(at, [62, 64, 67, 69, 72, 74, 76][value % 7])
      value++
      steps.push([at, value])
    }
  }
  steps.push([MISS + 0.15, 0])
  const gone = strip.children[18]
  if (gone) {
    tl.to(gone, { scale: 0.86, duration: 0.16, ease: 'power2.out' }, MISS + 0.05)
    tl.to(gone, { scale: 1, duration: 0.5, ease: 'pop' }, MISS + 0.21)
  }
  tl.to(strip, { x: -wide, duration: 0.9, ease: 'glide' }, B - 0.05)
  tl.to(strip, { x: -2 * wide, duration: 0.8, ease: 'glide' }, C - 0.3)
  tl.to(strip, { y: H, duration: 0.5, ease: 'power2.in' }, D - 0.35)
  for (const at of [B - 0.05, C - 0.3]) cue(at, 'whoosh', { long: 0.8, gain: 0.5 })
  cue(INTRO, 'whoosh', { long: 0.7, gain: 0.5 })

  // The day that it is, going from one to the next.
  const now = el(box, '', { x: 0, y: 0, w: 176, h: 78, r: 24, background: '#17161f', zIndex: '2' })
  words(now, 'Today', 44, { w: 176, y: 15, align: 'center', color: '#fff' })
  film.onFrame.push((time) => {
    let at = 0
    for (let i = 1; i < 21; i++) at += between(time, when(i) - 0.16, when(i) + 0.14)
    const week = between(time, B - 0.05, B + 0.85) + between(time, C - 0.3, C + 0.5)
    const hop = Math.sin((at % 1) * Math.PI) * 46
    const shown = between(time, A - 0.35, A) * (1 - between(time, D - 0.7, D - 0.4))
    // While the strip turns to the next week, it waits above.
    const pass = [B, C].map((from) => {
      const t = (time - from + 0.2) / 1.5
      return t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0
    })
    const x = left + at * (u + gap) - week * wide + u / 2 - 88
    now.style.opacity = `${shown * (1 - Math.min(1, ((pass[0] ?? 0) + (pass[1] ?? 0)) * 2.4))}`
    now.style.transform = `translate(${x}px, ${ROW - 108 - hop}px) scale(${mix(0.5, 1, shown)})`
  })

  const text = { x: 100, y: 190, size: 128 }
  streak([1130, 150, 350], A - 0.5, D - 0.1, steps)
  say(film, box, 'Do it on its day,|and it grows.', INTRO + 0.6, { ...text, until: B - 0.05 })
  say(film, box, 'Days that aren’t|planned do nothing.', B + 0.35, {
    ...{ ...text, size: 112, until: C + 0.9 },
  })
  say(film, box, 'A miss starts|it again.', MISS - 0.1, { ...text, until: MISS + 2.5 })
  cue(MISS + 0.05, 'thud', { gain: 0.8 })

  // Before the number falls, the best one is written down.
  const best = el(box, 'tile', { x: 1650, y: 196, w: 200, h: 280, r: 40 })
  best.dataset.area = 'education'
  const keep = MISS + 2.4
  words(best, 'Best', 54, { w: 200, y: 32, align: 'center' })
  words(best, '5', 180, { w: 200, y: 84, align: 'center', fontWeight: '800' })
  tl.fromTo(best, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, keep)
  cue(keep, 'pop', { note: NOTE.education })
  tl.to(best, { x: 900, duration: 0.45, ease: 'power2.in' }, D - 0.45)
  say(film, box, 'Your best one|stays.', keep + 0.05, { ...text, until: D })

  // Three times a week: whole weeks count.
  const [v, g] = [128, 16]
  const [gx, gy] = [560, 296]
  const E = D + 7.4
  const calendar = el(box, '', { x: gx, y: gy, w: 7 * v + 6 * g, h: 4 * v + 3 * g })
  const picks = [
    [0, 3, 5],
    [1, 2, 6],
    [0, 2, 4],
    [1, 4, 5],
  ]
  say(film, box, '3 times a week? Then weeks count.', D + 0.1, {
    ...{ x: 100, y: 130, size: 108, until: D + 4.9 },
  })
  for (let r = 0; r < 4; r++) {
    const row = el(calendar, '', { x: 0, y: r * (v + g), w: 7 * v + 6 * g, h: v })
    tl.fromTo(row, { x: W }, { x: 0, duration: 0.65 }, D + 0.1 + r * 0.07)
    const from = D + 1 + r * 0.85
    for (let c = 0; c < 7; c++) {
      const { fill } = day(row, c * (v + g), 0, v)
      const n = picks[r]?.indexOf(c) ?? -1
      if (n >= 0) fill(from + n * 0.17, 62 + n * 3 + r * 2)
    }
    const done = from + 0.55
    tl.to(row, { scale: 1.035, duration: 0.12, ease: 'power2.out' }, done)
    tl.to(row, { scale: 1, duration: 0.4, ease: 'pop' }, done + 0.12)
    const flame = icon(box, 'flame', 64, { x: gx + 7 * (v + g) + 24, y: gy + r * (v + g) + 32 })
    tl.fromTo(flame, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, done)
    const { all } = words(box, `${r + 1}`, 92, {
      ...{ x: gx + 7 * (v + g) + 100, y: gy + r * (v + g) + 14, fontWeight: '800' },
    })
    rise(film, all, done + 0.05)
    leave(film, all, D + 4.6)
    tl.to(flame, { scale: 0, duration: 0.2 }, D + 4.6)
    cue(done, 'tick', { note: 72 + r * 2, gain: 0.7 })
  }
  cue(D + 0.1, 'whoosh', { long: 0.7, gain: 0.5 })

  // Four weeks become the first of three months.
  const MONTHS = D + 4.8
  const m = 400
  const mx = (W - 3 * m - 2 * 40) / 2
  tl.to(
    calendar,
    {
      ...{ x: mx + 40 - gx, y: 452 - gy, scale: 0.325, transformOrigin: '0% 0%' },
      ...{ duration: 0.7, ease: 'glide' },
    },
    MONTHS,
  )
  say(film, box, 'Months do, too.', MONTHS + 0.35, {
    ...{ x: 0, y: 170, w: W, align: 'center', size: 150, until: E },
  })
  for (const [i, name] of ['October', 'November', 'December'].entries()) {
    const month = el(box, 'tile', { x: mx + i * (m + 40), y: 420, w: m, h: 400, r: 56 })
    month.dataset.area = 'education'
    const solid = el(month, 'solid')
    const faces = [el(month, ''), el(month, 'on')]
    for (const face of faces) {
      face.style.inset = '0'
      words(face, name, 58, { x: 40, y: 296, fontWeight: '800' })
    }
    icon(faces[1] ?? month, 'check', 130, { x: 230, y: 40, strokeWidth: '2.6' })
    if (i === 0) box.insertBefore(month, calendar)
    const at = MONTHS + 0.3 + i * 0.12
    tl.fromTo(month, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, at)
    const full = MONTHS + 1 + i * 0.36
    tl.to([solid, faces[1] ?? solid], { opacity: 1, duration: 0.18, ease: 'none' }, full)
    if (i === 0) tl.to(calendar, { opacity: 0, duration: 0.18, ease: 'none' }, full)
    cue(full, 'pop', { note: 67 + i * 5 })
    tl.to(month, { y: H, duration: 0.5, ease: 'power2.in' }, E - 0.4 + i * 0.05)
  }
  cue(MONTHS, 'whoosh', { long: 0.7, gain: 0.5 })

  // A pause.
  const [pu, pg] = [178, 22]
  const px = (W - 9 * pu - 8 * pg) / 2
  const F = E + 5.4
  const runs: [number, number][] = [[E + 0.2, 7]]
  const paused = el(box, '')
  for (let i = 0; i < 9; i++) {
    const { whole, tile, fill } = day(paused, px + i * (pu + pg), ROW, pu, WEEK[i % 7])
    tl.fromTo(whole, { y: H - ROW + 40 }, { y: 0, duration: 0.55 }, E - 0.1 + i * 0.04)
    const at = E + 0.95 + i * 0.36
    if (i === 3 || i === 4 || i === 5) {
      const rest = el(tile, '', { inset: '0', background: 'var(--surface)', opacity: '0' })
      icon(rest, 'pause', pu * 0.36, { x: pu * 0.32, y: pu * 0.32, color: 'var(--muted)' })
      tl.to(rest, { opacity: 1, duration: 0.2, ease: 'none' }, at)
      cue(at, 'tick', { note: 55, gain: 0.7 })
    } else {
      const n = i < 3 ? i : i - 3
      fill(at, 64 + n * 2)
      runs.push([at, 8 + n])
    }
  }
  streak([1180, 130, 400], E + 0.15, F - 0.05, runs)
  say(film, box, 'A pause|protects it.', E + 0.2, { ...text, size: 150, until: F - 0.05 })
  tl.to(paused, { y: H, duration: 0.5, ease: 'power2.in' }, F - 0.4)

  // Ticked later: today and the two days before.
  const [lu, lg] = [290, 34]
  const lx = (W - 5 * lu - 4 * lg) / 2
  const K = F + 4.7
  const late = el(box, '')
  for (const [i, name] of ['Sat', 'Sun', 'Mon', 'Tue', 'Today'].entries()) {
    const x = lx + i * (lu + lg)
    const { whole, fill } = day(late, x, 560, lu, name)
    tl.fromTo(whole, { y: H - 520 }, { y: 0, duration: 0.6 }, F - 0.05 + i * 0.05)
    if (i !== 3) fill(F + 0.35 + i * 0.05, 60 + i * 2)
    else fill(F + 2.6, NOTE.education + 5)
    if (i < 2) {
      const shut = el(late, '', { x: x + lu - 74, y: 540, w: 96, h: 96, r: 30 })
      shut.style.background = '#17161f'
      icon(shut, 'lock', 50, { x: 23, y: 22, color: '#fff' })
      tl.fromTo(shut, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, F + 1 + i * 0.1)
    } else {
      const ring = el(late, '', { x: x - 12, y: 548, w: lu + 24, h: lu + 24, r: 58 })
      ring.style.border = '7px solid var(--ink)'
      tl.fromTo(
        ring,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 0.35 },
        F + 1.4 + i * 0.1,
      )
    }
  }
  tap(film, late, lx + 3 * (lu + lg) + lu / 2, 560 + lu / 2, F + 2.6, 120)
  say(film, box, 'Forgot to tick? You have two days.', F + 0.2, {
    ...{ x: 0, y: 210, w: W, align: 'center', size: 116, until: K },
  })
  tl.to(late, { y: H, duration: 0.5, ease: 'power2.in' }, K - 0.35)

  // Consistency.
  const [cu, cg] = [150, 16]
  const cx = (W - 10 * cu - 9 * cg) / 2
  const BADGE = K + 5.6
  const missed = [4, 11, 12, 19, 26]
  const month = el(box, '')
  for (let i = 0; i < 30; i++) {
    const { whole, fill } = day(
      month,
      cx + (i % 10) * (cu + cg),
      520 + Math.floor(i / 10) * (cu + cg),
      cu,
    )
    tl.fromTo(whole, { y: H - 480 }, { y: 0, duration: 0.5 }, K - 0.1 + (i % 10) * 0.025)
    if (missed.includes(i)) continue
    const at = K + 0.9 + i * 0.05
    const { cues } = film
    const before = cues.length
    fill(at, 60 + (i % 5) * 3)
    // Not every one of them is heard.
    if (i % 3) cues.length = before
  }
  const per = words(box, '0%', 330, {
    ...{ x: 1140, y: 120, w: 680, align: 'right', fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, per.all, K + 0.5)
  const [number] = per.all
  if (number) count(film, number, 0, 83, K + 0.9, 1.7, (n) => `${Math.round(n)}%`)
  leave(film, per.all, BADGE - 0.5)
  let t = say(film, box, 'Consistency:|25 of 30 days.', K + 0.2, {
    ...{ ...text, y: 170, size: 116, until: K + 3.2 },
  })
  say(film, box, 'One missed day|changes little.', t, { ...text, y: 170, size: 116, until: BADGE })

  // Thirty days in a row are worth a badge.
  const phone = phoneOn(film, box, { x: 1190, y: 120, w: 540, at: BADGE - 0.1 })
  phone.show('today-3', 0)
  tl.to(month, { y: H, duration: 0.5, ease: 'power2.in' }, BADGE - 0.3)
  phone.show('streak-mark', BADGE + 1.1)
  cue(BADGE + 1.15, 'shine')
  phone.near('card', BADGE + 1.1, { zoom: 1.5, to: [1330, 600] })
  t = say(film, box, 'A badge|for 7, 30,|100 and|365 days.', BADGE + 0.4, {
    ...{ x: 100, y: 240, size: 150, until: BADGE + 4 },
  })
  phone.lift([32, 593, 80, 80], t - 0.1, duration + 1, { by: 1.5, dx: -40, dy: -10 })
  say(film, box, 'Or for 4,|12, 26 and|52 weeks.', t, {
    ...{ x: 100, y: 310, size: 150, until: duration + 1 },
  })
}
