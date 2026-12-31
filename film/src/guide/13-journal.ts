import { chance, door, el, type Film, icon, NOTE, rise, tap, words } from '../kit'
import { cut } from '../photo'
import { caption, chapter, heading, INTRO, phoneOn, say, typed } from './kit'

export const duration = 52.4
type Box = [x: number, y: number, w: number, h: number]

/** Written at once, kept by itself, found again, and nobody else reads it. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 13, duration, [230, 292])

  // An empty page. The camera follows the pen.
  const phone = phoneOn(film, box, { x: 640, y: 150, w: 640, at: INTRO - 0.05 })
  phone.show('journal-new-empty', 0)
  const page = (y: number): Box => [16, y, 358, 60]
  const near = { zoom: 1.9, to: [1290, 520] as [number, number] }
  phone.near(page(150), INTRO + 0.95, near)
  const left = { x: 76, y: 380, size: 128 }
  let s = say(film, box, 'Open it,|and write.', INTRO + 1.1, { ...left, until: 7 })
  const DONE = 'journal-writing'
  phone.write(DONE, [16, 131, 170, 31], 4.1, 0.8)
  phone.write(DONE, [16, 172, 145, 29], 5.1, 0.7)
  phone.near(page(215), 5.7, near)
  phone.write(DONE, [16, 213, 354, 26], 6, 1.2)
  phone.write(DONE, [16, 240, 320, 26], 7.25, 1.1)

  /** A mark beside the words, on a dark tile. */
  const mark = (name: 'check' | 'wifi-off', at: number, until: number) => {
    const sign = el(box, '', { x: 80, y: 210, w: 130, h: 130, r: 32, background: '#17161f' })
    icon(sign, name, 74, { x: 28, y: 28, color: '#fff' })
    tl.fromTo(sign, { scale: 0, rotate: -14 }, { scale: 1, rotate: 0, ease: 'pop' }, at)
    tl.to(sign, { scale: 0, duration: 0.25, ease: 'power2.in' }, until - 0.35)
    cue(at, name === 'check' ? 'pop' : 'tick', { note: name === 'check' ? 72 : 50 })
  }
  mark('check', s + 0.35, s + 2.5)
  s = say(film, box, 'It saves|itself.', s, { ...left, until: s + 2.5 })
  mark('wifi-off', s + 0.2, s + 2.8)
  phone.near(page(330), s - 0.6, near)
  phone.write(DONE, [16, 284, 191, 34], s, 0.75)
  phone.write(DONE, [16, 332, 184, 34], s + 0.95, 0.65)
  phone.write(DONE, [16, 381, 187, 34], s + 1.8, 0.75)
  s = say(film, box, 'Also without|a connection.', s, { ...left, size: 98, until: s + 2.8 })

  // The small bar over the keyboard, each of its keys once.
  phone.near(page(400), s - 0.3, near)
  const bar = cut(box, 'journal-new-empty', [0, 792, 390, 52], {
    x: 716,
    y: 927,
    scale: 2.943,
    r: 0,
  })
  bar.style.boxShadow = '0 -3px 0 #e4e3ea'
  tl.fromTo(bar, { y: 240 }, { y: 0, duration: 0.5 }, s - 0.2)
  const kinds: [text: string, x: number][] = [
    ['Headings', 267],
    ['Checklists', 26],
    ['Lists', 75],
    ['Quotes', 314],
  ]
  for (const [i, [text, x]] of kinds.entries()) {
    const at = s + 0.25 + i * 0.58
    say(film, box, text, at, { x: 76, y: 250 + i * 138, size: 112, until: s + 4.1 })
    tap(film, bar, x * 2.943, 78, at + 0.05, 130)
    cue(at + 0.08, 'pop', { note: 57 + i * 5, gain: 0.7 })
  }
  phone.change(DONE, [[16, 431, 358, 54]], s + 2.2)
  s += 4.1
  tl.to(bar, { y: 240, duration: 0.4, ease: 'power2.in' }, s - 0.5)

  // What an entry can carry leaves the phone, one thing after the other.
  phone.move(s - 0.3, { x: 1180, y: 105, zoom: 0.94 })
  say(film, box, 'Add what|you like.', s, { x: 120, y: 380, size: 150, until: s + 1.9 })
  phone.tap([16, 84, 200, 30], s + 0.7)
  phone.show('journal-writing', s + 0.9, 'cut')
  phone.show('journal-details', s + 0.95, 'sheet')
  const parts: [text: string, spot: Box][] = [
    ['Your mood.', [24, 190, 342, 80]],
    ['A few tags.', [24, 330, 342, 98]],
    ['The goal|it’s about.', [16, 644, 358, 58]],
    ['A daily note,|or a reflection.', [24, 571, 342, 52]],
  ]
  for (const [i, [text, spot]] of parts.entries()) {
    const at = s + 1.85 + i * 1.6
    const until = at + (i === 3 ? 2.1 : 1.6)
    const y = text.includes('|') ? 270 : 340
    say(film, box, text, at, { x: 120, y, size: 132, until })
    const piece = phone.take(box, spot, at - 0.05, { x: 120, y: 590, by: 2.55, shadow: true })
    tl.to(piece, { x: -1100, rotate: -5, duration: 0.4, ease: 'power2.in' }, until - 0.42)
  }
  s += 1.85 + 4 * 1.6 + 0.5

  // Two texts of one page.
  phone.show('journal-two-versions-sheet', s - 0.35, 'push')
  phone.move(s - 0.35, { x: 640, y: 110, zoom: 1, long: 0.7 })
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
  heading(film, 0, s + 0.3)

  // Every entry and every check-in, as one wall that moves.
  s = t - 0.3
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
