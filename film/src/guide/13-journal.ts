import { chance, door, el, type Film, icon, NOTE, rise, tap, words } from '../kit'
import { cut } from '../photo'
import { behind, caption, chapter, heading, INTRO, phoneOn, say, typed } from './kit'

export const duration = 48.9
type Box = [x: number, y: number, w: number, h: number]
const TINT = '#e0dcec'

/** Written at once, kept by itself, found again, and nobody else reads it. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 13, duration, [230, 292])

  // The page is the picture: what is written stands as large as the screen, set as the app sets it.
  const violet = behind(film, box, TINT, INTRO + 0.05)
  heading(film, 0, INTRO + 0.9)
  const pen = writing(film, box)
  const bar = cut(box, 'journal-new-empty', [0, 792, 390, 52], {
    x: 453,
    y: 918,
    scale: 2.6,
    r: 16,
  })
  tl.fromTo(bar, { y: 260 }, { y: 0, duration: 0.5 }, INTRO + 0.35)
  /** One of the keys over the keyboard. */
  const press = (x: number, at: number) => {
    tap(film, bar, x * 2.6, 68, at, 130)
    cue(at + 0.03, 'pop', { note: 60, gain: 0.6 })
  }
  const over = { y: 50, size: 70 }
  let s = caption(film, box, 'Open it, and write.', INTRO + 0.75, { ...over, until: 6 })
  pen.line('Before the race', 'title', 3.5, 0.85)
  press(267, 4.75)
  pen.line('Where I started', 'heading', 4.9, 0.75)
  pen.camera(-400, 5.5)
  s = caption(film, box, 'It saves itself.', s, { ...over, until: s + 2.6 })
  pen.line('Three months ago I could not reach the corner.', 'first', 6, 1.25)
  pen.line('This morning I ran past the river and back.', 'second', 7.35, 1.05)
  s = caption(film, box, 'Also without a connection.', s, { ...over, until: s + 3 })
  pen.camera(-1040, s - 3.1)
  press(26, s - 2.8)
  pen.check('Sleep before eleven', 0, s - 2.6, true)
  pen.check('Lay out my shoes', 1, s - 1.75, true)
  pen.check('Eat something light', 2, s - 0.95, false)
  const from = s
  pen.camera(-1330, s - 0.05)
  s = caption(film, box, 'Headings, checklists, lists, quotes.', s, { ...over, until: s + 3.4 })
  for (const [i, x] of [267, 26, 75, 314].entries()) press(x, from + 0.45 + i * 0.4)
  pen.quote('Slow is still forward.', from + 1.75, 0.9)
  tl.to(bar, { y: 260, duration: 0.35, ease: 'power2.in' }, s - 0.4)

  // The page shrinks into the phone, and what an entry can carry flies out of its sheet.
  const phone = phoneOn(film, box, { x: 690, y: 96, w: 540, at: s - 0.25 })
  phone.show('journal-writing', 0)
  const lid = el(phone.glass, '', { inset: '0', background: 'var(--bg)' })
  box.append(pen.paper)
  pen.land(phone.where([0, 0, 1, 1], s), phone.scale, s - 0.25)
  tl.to([lid, pen.paper], { opacity: 0, duration: 0.12, ease: 'none' }, s + 0.6)
  phone.tap([16, 84, 200, 30], s + 0.85)
  phone.show('journal-details', s + 1, 'sheet')
  const parts: [text: string, spot: Box, x: number, y: number][] = [
    ['Your mood.', [24, 190, 342, 80], 60, 250],
    ['A few tags.', [12, 330, 354, 98], 1272, 250],
    ['The goal|it’s about.', [12, 644, 354, 58], 60, 620],
    ['A daily note,|or a reflection.', [24, 571, 342, 52], 1272, 620],
  ]
  const first = s + 1.55
  s = first + 4 * 0.95 + 1.5
  const flown = parts.map(([text, spot, x, y], i) => {
    const at = first + i * 0.95
    say(film, box, text, at + 0.1, { x, y, size: 80, until: s })
    const high = text.includes('|') ? 190 : 105
    return phone.take(box, spot, at, { x, y: y + high, by: 588 / spot[2] })
  })
  tl.to(flown, { scale: 0.3, opacity: 0, duration: 0.3, ease: 'power2.in' }, s - 0.4)

  // Two texts of one page.
  phone.show('journal-two-versions-sheet', s - 0.25, 'push')
  const top = { x: 0, y: 105, w: W, align: 'center', size: 116 }
  const two = [268, 510].map((y, i) =>
    phone.take(box, [24, y, 342, 224], s + 0.4, {
      ...{ x: i ? 1010 : 110, y: 330, by: 2.34, shadow: true, from: 'journal-two-versions-sheet' },
    }),
  )
  tl.to(phone.box, { y: 1100, duration: 0.5, ease: 'power2.in' }, s + 0.4)
  let t = say(film, box, 'Changed on two devices?', s + 0.85, { ...top, until: s + 3.3 })
  const keep = cut(box, 'journal-two-versions-sheet', 'button:Keep both', {
    ...{ x: 560, y: 905, scale: 2.34, r: 14 },
  })
  tl.fromTo(keep, { y: 250 }, { y: 0, duration: 0.5 }, t + 0.3)
  tap(film, keep, 400, 61, t + 1.7, 130)
  tl.fromTo(
    keep,
    { scale: 1 },
    { scale: 0.95, duration: 0.08, immediateRender: false, yoyo: true, repeat: 1 },
    t + 1.7,
  )
  cue(t + 1.75, 'pop', { note: NOTE.spiritual + 12 })
  t = say(film, box, 'Both texts are kept. You choose.', t, { ...top, until: t + 3 })
  tl.to(keep, { y: 250, duration: 0.35, ease: 'power2.in' }, t - 0.4)

  // Every entry and every check-in, as one wall that moves.
  s = t - 0.3
  tl.to(violet, { opacity: 0, duration: 0.4, ease: 'none' }, s)
  const LONG = 'journal-long'
  const wall: Box[][] = [
    [
      [16, 128, 358, 142.2],
      [16, 1132, 358, 108],
      [16, 1019, 358, 102],
      [16, 1738, 358, 142.2],
    ],
    [
      [16, 334, 358, 121],
      [16, 464.8, 358, 142.2],
      [16, 783.3, 358, 172.4],
      [16, 1019, 358, 102],
    ],
    [
      [16, 675, 358, 102],
      [16, 2378.2, 358, 108],
      [16, 464.8, 358, 142.2],
      [16, 1132, 358, 108],
    ],
  ]
  const by = 1.66
  const cards: { card: HTMLElement; found: boolean; mid: [number, number] }[] = []
  const all = el(box, '', { inset: '0' })
  for (const [c, column] of wall.entries()) {
    let y = [170, -40, 60][c] ?? 0
    const lane = el(all, '', { x: 56 + c * 607, y: 0 })
    for (const [r, spot] of column.entries()) {
      const card = cut(lane, LONG, spot, { x: 0, y, scale: by })
      const from = s + 0.1 + c * 0.09 + r * 0.11
      tl.fromTo(card, { y: 1700, rotate: 5 }, { y: 0, rotate: 0, duration: 0.7 }, from)
      if (r < 3) cue(from + 0.2, 'tick', { note: 57 + c * 3 + r * 4, gain: 0.45, pan: c - 1 })
      cards.push({ card, found: spot[1] === 783.3, mid: [56 + c * 607, y] })
      y += spot[3] * by + 20
    }
    tl.fromTo(lane, { y: 20 }, { y: -40 + c * 14, duration: 8, ease: 'none' }, s)
  }
  tl.to(two, { y: 900, duration: 0.45, ease: 'power2.in', stagger: 0.06 }, s - 0.05)
  return finish(film, box, s, cards, all)
}

/** Search, and then the lock. */
function finish(
  film: Film,
  box: HTMLElement,
  s: number,
  cards: { card: HTMLElement; found: boolean; mid: [number, number] }[],
  all: HTMLElement,
) {
  const { tl, cue, W } = film
  // One wrong letter, and still the right page.
  const FIND = caption(film, box, 'Every page, and every check-in.', s + 0.9)

  const field = el(box, '', {
    background: '#17161f',
    color: '#fff',
    x: 560,
    y: 770,
    w: 800,
    h: 170,
  })
  field.style.borderRadius = '44px'
  icon(field, 'search', 78, { x: 48, y: 46 })
  tl.fromTo(field, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, ease: 'pop' }, FIND)
  const { end } = typed(film, field, 'runing', FIND + 0.4, {
    ...{ x: 160, y: 42, size: 84, long: 0.8, fontWeight: '700' },
  })
  const [hit] = cards.filter(({ found }) => found)
  tl.to(
    cards.filter(({ found }) => !found).map(({ card }) => card),
    { opacity: 0.1, scale: 0.94, duration: 0.35 },
    end + 0.15,
  )
  if (hit) {
    const real = cut(box, 'journal-search', 'entry:What running is teaching me', {
      ...{ x: 408, y: 130, scale: 3.08 },
    })
    const start = { x: hit.mid[0] - 408, y: hit.mid[1] - 130, scale: 1.66 / 3.08 }
    tl.fromTo(real, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, end + 0.15)
    tl.fromTo(
      real,
      { ...start, transformOrigin: '0% 0%' },
      { x: 0, y: 0, scale: 1, duration: 0.7, ease: 'glide' },
      end + 0.2,
    )
    tl.to(hit.card, { opacity: 0, duration: 0.12, ease: 'none' }, end + 0.15)
    tl.to([real, field, all], { opacity: 0, duration: 0.01 }, end + 4)
  }
  cue(end + 0.2, 'pop', { note: 76 })
  const { all: found } = words(box, 'Search forgives small mistakes.', 64, {
    ...{ y: 975, w: W, align: 'center', letterSpacing: '-0.03em' },
  })
  rise(film, found, end + 0.45)

  // The lock closes over it.
  const LOCK = end + 3.1
  const night = door(film, 'spiritual', LOCK, 60, [960, 430])
  const phone = phoneOn(film, night, { x: 690, y: 96, w: 540, at: LOCK + 0.15 })
  phone.show('journal-lock', 0)
  const said = { size: 104, y: 330, w: 560 }
  const until = LOCK + 3.8
  say(film, night, 'Lock it|with a PIN,', LOCK + 0.6, { ...said, x: 80, until })
  say(film, night, 'or your|fingerprint.', LOCK + 1.5, { ...said, x: 1290, until })
  for (const [name, x, at] of [
    ['lock', 80, LOCK + 0.8],
    ['fingerprint-pattern', 1290, LOCK + 1.7],
  ] as const) {
    const sign = icon(night, name, 190, { x, y: 600, strokeWidth: '1.7' })
    tl.fromTo(sign, { scale: 0 }, { scale: 1, ease: 'pop' }, at)
    tl.to(sign, { scale: 0, duration: 0.25, ease: 'power2.in' }, until - 0.4)
    cue(at, 'pop', { note: NOTE.spiritual + (x > 960 ? 12 : 0), pan: x / 960 - 1 })
  }

  // What stays hidden, and what the lock can't do.
  phone.move(until - 0.35, { x: 130, y: 130, zoom: 1 })
  heading(film, 0, until - 0.35)
  const page = words(
    night,
    'Nearly skipped the run.|Went anyway, slowly.|Tomorrow I’ll put my|shoes by the door.',
    96,
    { x: 760, y: 130, lineHeight: '1.36', letterSpacing: '-0.03em' },
  )
  rise(film, page.all, until, { each: 0.02 })
  const OPEN = until + 6.2
  for (const [i, word] of page.all.entries()) {
    const outer = word.parentElement as HTMLElement
    const lid = el(outer, '', {
      ...{ inset: '0.16em 0.04em 0.1em 0.04em', borderRadius: '0.18em' },
      background: ['#6a57a3', '#8f7cc9', '#5a4596'][Math.floor(chance(i + 40) * 3)] ?? '#6a57a3',
    })
    lid.style.position = 'absolute'
    const at = until + 1 + i * 0.05
    const [shut, open] = [{ transformOrigin: '0% 50%' }, { transformOrigin: '100% 50%' }]
    tl.fromTo(lid, { scaleX: 0, ...shut }, { scaleX: 1, duration: 0.24 }, at)
    tl.set(lid, open, OPEN)
    tl.to(lid, { scaleX: 0, duration: 0.24 }, OPEN + 1.3 + i * 0.04)
    if (i % 3 > 0) continue
    cue(at, 'tick', { note: 57 + (i % 4) * 3, gain: 0.4 })
    cue(OPEN + 1.3 + i * 0.04, 'tick', { note: 69 + (i % 4) * 3, gain: 0.4 })
  }
  cue(until + 1.8, 'thud', { gain: 0.8 })
  const below = { x: 760, y: 740, size: 100 }
  const t = say(film, night, 'Locked,|nothing of it shows.', until + 0.9, {
    ...{ ...below, until: until + 3.5 },
  })
  say(film, night, 'It guards the screen.|It isn’t full encryption.', t, {
    ...{ ...below, until: OPEN + 1.2 },
  })
  const [near, mid, far] = [97, 194, 293]
  const keys: [x: number, y: number][] = [
    [near, 382],
    [mid, 449],
    [mid, 314],
    [far, 382],
  ]
  const { scale } = phone
  for (const [i, [x, y]] of keys.entries()) {
    const when = OPEN + i * 0.27
    phone.tap([x - 1, y - 1, 2, 2], when)
    const dot = el(phone.glass, '', {
      ...{ x: (147 + i * 32 - 8) * scale, y: (199 - 8) * scale, w: 16 * scale, h: 16 * scale },
      ...{ r: 16 * scale, background: '#17161f' },
    })
    tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.2, ease: 'pop' }, when + 0.04)
    tl.to(dot, { opacity: 0, duration: 0.05 }, OPEN + 1.25)
  }
  phone.show('journal-long', OPEN + 1.2)
  cue(OPEN + 1.25, 'shine', { gain: 0.8 })
}

/** How the app sets a page: size, weight and where its lines begin, all in the app's own pixels. */
const LINES = {
  title: [24, 700, 133.6],
  heading: [20, 700, 175],
  first: [18, 500, 214.7],
  second: [18, 500, 241.7],
} as const

/** A page on which somebody writes, 4.6 times as large as in the app. */
function writing(film: Film, box: HTMLElement) {
  const { tl, cue } = film
  const S = 4.6
  const START = [72, -290] as const
  const paper = el(box, '', { x: START[0], y: START[1], w: 390 * S, h: 844 * S })
  paper.style.transformOrigin = '0% 0%'
  const put = (
    text: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    at: number,
    long: number,
  ) =>
    typed(film, paper, text, at, {
      ...{
        x: x * S,
        y: y * S,
        size: size * S,
        long,
        fontWeight: `${weight}`,
        letterSpacing: '-0.015em',
      },
      stay: false,
    }).box
  const upper: HTMLElement[] = []
  return {
    paper,
    line(text: string, kind: keyof typeof LINES, at: number, long: number) {
      const [size, weight, y] = LINES[kind]
      upper.push(put(text, 16, y, size, weight, at, long))
    },
    check(text: string, n: number, at: number, done: boolean) {
      const y = 288 + n * 48.3
      const row = el(paper, '', { x: 0, y: 0 })
      upper.push(row)
      const square = el(row, '', { x: 16 * S, y: y * S, w: 24 * S, h: 24 * S, r: 7 * S })
      square.style.border = `${2 * S}px solid #7d7b8c`
      tl.fromTo(square, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'pop' }, at)
      const line = put(text, 54, y + 5.8, 18, 500, at + 0.1, 0.45)
      row.append(line)
      if (!done) return
      const full = el(row, '', { x: 16 * S, y: y * S, w: 24 * S, h: 24 * S, r: 7 * S })
      Object.assign(full.style, { background: '#17161f', color: '#fff' })
      icon(full, 'check', 18 * S, { x: 3 * S, y: 3 * S, strokeWidth: '3' })
      const strike = el(row, '', {
        x: 54 * S,
        y: (y + 15.3) * S,
        h: 1.2 * S,
        background: '#5d5b6b',
      })
      strike.style.width = `${(n ? 129 : 150) * S}px`
      tl.fromTo(full, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'pop' }, at + 0.66)
      tl.fromTo(
        strike,
        { scaleX: 0, transformOrigin: '0% 50%' },
        { scaleX: 1, duration: 0.22, ease: 'none' },
        at + 0.68,
      )
      tl.to(line, { color: '#5d5b6b', duration: 0.1 }, at + 0.7)
      cue(at + 0.68, 'pop', { note: 64 + n * 5, gain: 0.7 })
    },
    quote(text: string, at: number, long: number) {
      const block = el(paper, '', { x: 16 * S, y: 432 * S, w: 358 * S, h: 51 * S, r: 14 * S })
      block.style.background = '#fff'
      tl.fromTo(
        block,
        { scaleX: 0, transformOrigin: '0% 50%' },
        { scaleX: 1, duration: 0.4, ease: 'glide' },
        at - 0.3,
      )
      put(text, 32.3, 447.4, 18, 500, at, long)
    },
    camera(y: number, at: number) {
      tl.to(paper, { y: y - START[1], duration: 0.8, ease: 'glide' }, at)
      // What would lie under the words at the top steps back.
      const gone = y < -1300 ? 5 : y < -1000 ? 4 : 0
      if (gone) tl.to(upper.slice(0, gone), { opacity: 0, duration: 0.35 }, at)
      cue(at, 'sweep', { long: 0.7, gain: 0.3 })
    },
    /** The whole page lands on a screen whose corner is at `x`, `y`. */
    land([x, y]: readonly number[], scale: number, at: number) {
      tl.to(upper, { opacity: 1, duration: 0.3 }, at)
      const to = { x: (x ?? 0) - START[0], y: (y ?? 0) - START[1], scale: scale / S }
      tl.to(paper, { ...to, duration: 0.85, ease: 'glide' }, at)
      cue(at, 'whoosh', { long: 0.8, gain: 0.45 })
    },
  }
}
