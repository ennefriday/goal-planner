import type { IconName } from '../icons'
import {
  type Area,
  between,
  chance,
  clamp,
  door,
  el,
  type Film,
  icon,
  leave,
  mix,
  NOTE,
  rise,
  tap,
  words,
} from '../kit'
import { cut } from '../photo'
import { chapter, heading, INTRO, phoneOn, say } from './kit'

export const duration = 57.8
const [W, H] = [1920, 1080]
const TINT = '#f5dce8'
const PINK = '#c2256e'
const heavy = { fontWeight: '800', letterSpacing: '-0.055em' }

/** Four weeks, and the days on which each of the five ways asks for something. */
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const WEEKS = [
  [0, 3, 5],
  [1, 2, 6],
  [0, 2, 4],
  [1, 4, 5],
]
const WAYS: [text: string, more: string, on: (day: number) => boolean][] = [
  ['Every|day', '', () => true],
  ['Chosen|days', 'such as Mon, Wed, Fri', (day) => [0, 2, 4].includes(day % 7)],
  [
    '3 times|a week',
    'on any days',
    (day) => WEEKS[Math.floor(day / 7)]?.includes(day % 7) ?? false,
  ],
  ['4 times|a month', 'on any days', (day) => [2, 8, 18, 24].includes(day)],
  ['Every|3 days', '', (day) => day % 3 === 0],
]

/** From a name to a page of its own: how often, when, how much, for what, and how a habit rests or ends. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 5, duration, [1711, 735])
  const paper = el(box, '', { inset: '0', background: TINT })
  const text = { x: 112, y: 330, size: 150 }

  // Only a name, as large as the picture. Then the rest of the form.
  heading(film, 0, INTRO + 0.2)
  // It would be in the way on all these colours.
  film.stage.querySelector('.head')?.classList.remove('head')
  let t = say(film, paper, 'A habit only needs a name.', INTRO + 0.2, {
    ...{ x: 112, y: 170, size: 128, until: INTRO + 3.7 },
  })
  const name = 'Meditate'
  const [letters] = words(paper, name, 460, { x: 96, y: 400, ...heavy }).all
  const wide = letters?.parentElement?.offsetWidth ?? 0
  const caret = el(paper, '', { x: 0, y: 450, w: 20, h: 380, r: 10, background: 'var(--ink)' })
  film.onFrame.push((time) => {
    const n = Math.floor(clamp((time - INTRO - 1) / 1.1) * name.length + 0.001)
    if (letters) letters.textContent = name.slice(0, n) || ' '
    const end = letters && n ? letters.offsetWidth : 0
    caret.style.transform = `translateX(${112 + Math.min(end, wide)}px)`
    caret.style.opacity =
      time > INTRO + 0.6 && time < INTRO + 3.4 && Math.floor(time / 0.4) % 2 === 0 ? '1' : '0'
  })
  for (let i = 0; i < name.length; i++) cue(INTRO + 1 + i * 0.14, 'type', { gain: 0.8 })
  if (letters) leave(film, [letters], t - 0.45)
  const phone = phoneOn(film, paper, { x: 1140, y: 110, w: 620, at: t - 0.25 })
  phone.show('habit-new-empty', 0)
  phone.tap([24, 474, 342, 42], t + 0.75)
  phone.show('habit-new-often', t + 0.9)
  phone.near([24, 330, 342, 220], t + 1, { zoom: 1.35, to: [1430, 560], long: 0.7 })
  t = say(film, paper, 'How often?|Five ways.', t + 0.1, { ...text, until: t + 2.9 })

  // The five ways, on four weeks. A day that changes turns over.
  const each = 1.95
  const START = t + 0.2
  const END = START + each * WAYS.length
  phone.move(START - 0.45, { y: 1400, turn: 8, long: 0.6 })
  const weeks = el(box, '', { inset: '0' })
  const [u, gap] = [172, 16]
  const [ox, oy] = [W - 84 - 7 * u - 6 * gap, 246]
  const tags = DAYS.map(
    (day, i) =>
      words(weeks, day, 48, { x: ox + i * (u + gap), y: oy - 78, w: u, align: 'center' }).box,
  )
  tl.fromTo(tags, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, START)
  tl.to(tags, { opacity: 0, duration: 0.2, ease: 'none' }, END - 0.3)
  const days = Array.from({ length: 28 }, (_, i) => {
    const [c, r] = [i % 7, Math.floor(i / 7)]
    const [x, y] = [ox + c * (u + gap), oy + r * (u + gap)]
    const tile = el(weeks, '', { x, y, w: u, h: u })
    const pale = el(tile, '', { inset: '0', borderRadius: '30px', background: '#fff' })
    const full = el(tile, '', { inset: '0', borderRadius: '30px', background: PINK })
    icon(full, 'check', 92, { x: 40, y: 40, strokeWidth: '2.8', color: '#fff' })
    tl.fromTo(
      tile,
      { y: H - y + 80, rotate: chance(i) * 40 - 20 },
      { y: 0, rotate: 0, duration: 0.6 },
      START - 0.3 + (c + r) * 0.02,
    )
    tl.to(
      tile,
      { y: H - y + 80, rotate: chance(i + 50) * 40 - 20, duration: 0.45, ease: 'power2.in' },
      END - 0.35 + (c + 3 - r) * 0.015,
    )
    return { pale, full, wait: (c + r) * 0.045 }
  })
  cue(START - 0.3, 'whoosh', { long: 0.7, gain: 0.5 })
  cue(END - 0.35, 'whoosh', { long: 0.6, gain: 0.5 })
  film.onFrame.push((time) => {
    if (time < START - 0.6 || time > END + 0.6) return
    for (const [i, { pale, full, wait }] of days.entries()) {
      let is = false
      let turn = 1
      for (const [way, [, , asks]] of WAYS.entries()) {
        const at = START + way * each + 0.2 + wait
        if (time < at) break
        const was = way > 0 && (WAYS[way - 1]?.[2](i) ?? false)
        const p = clamp((time - at) / 0.46)
        is = p > 0.5 ? asks(i) : was
        turn = was === asks(i) ? 1 : Math.abs(Math.cos(p * Math.PI))
      }
      full.style.opacity = is ? '1' : '0'
      full.style.transform = pale.style.transform = `scaleX(${Math.max(0.02, turn)})`
    }
  })
  for (const [i, [way, more, asks]] of WAYS.entries()) {
    const at = START + i * each
    const until = at + each + 0.1
    say(film, weeks, way, at + 0.1, { x: 96, y: 380, size: 122, until })
    if (more) say(film, weeks, more, at + 0.35, { x: 100, y: 660, size: 41, until })
    let n = 0
    for (let day = 0; day < 28 && n < 5; day++)
      if (asks(day) && day % (i === 0 ? 5 : 1) === 0 && (i === 0 || !WAYS[i - 1]?.[2](day)))
        cue(at + 0.4 + ((day % 7) + Math.floor(day / 7)) * 0.045, 'pop', {
          note: NOTE.relationships + n++ * 2,
          gain: 0.55,
        })
  }

  // When: a clock. One time, several, or the whole day.
  const CLOCK = END - 0.05
  const clock = door(film, 'relationships', CLOCK, duration + 1, [1390, 545], 300)
  const [cx, cy, reach] = [1390, 540, 405]
  const phrases = ['At a time,', 'at several,', 'or any time.']
  const AMOUNT = CLOCK + 4.6
  const at3 = [CLOCK + 0.4, CLOCK + 1.75, CLOCK + 3.1]
  for (const [i, phrase] of phrases.entries())
    say(film, clock, phrase, at3[i] ?? CLOCK, {
      ...{ x: 112, y: 260 + i * 180, size: 160, until: AMOUNT + 0.1 },
    })
  const hours: [time: number, label: string, group: number][] = [
    [7.5, '7:30', 0],
    [12, '12:00', 1],
    [18, '18:00', 1],
  ]
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    const s = i % 3 ? 74 : 104
    const mark = el(clock, '', {
      ...{ x: cx + Math.sin(angle) * reach - s / 2, y: cy - Math.cos(angle) * reach - s / 2 },
      ...{ w: s, h: s, r: s * 0.28, background: 'rgb(255 255 255 / 0.28)' },
    })
    const lit = el(mark, '', { inset: '0', borderRadius: 'inherit', background: '#fff' })
    const full = (at3[2] ?? 0) + 0.25 + i * 0.05
    tl.fromTo(lit, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, full)
    tl.fromTo(mark, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, CLOCK + 0.3 + i * 0.03)
    tl.to(mark, { scale: 1.25, duration: 0.1 }, full)
    tl.to(mark, { scale: 1, duration: 0.35, ease: 'pop' }, full + 0.1)
    if (i % 3 === 0) cue(full, 'pop', { note: 64 + i, gain: 0.7 })
  }
  // The two hands go to each time in turn, and then once around.
  const turns: [at: number, hour: number][] = [
    [at3[0] ?? 0, 7.5],
    [(at3[1] ?? 0) + 0.05, 12],
    [(at3[1] ?? 0) + 0.65, 18],
    [(at3[2] ?? 0) + 0.1, 31.5],
  ]
  const hands = [
    [22, 220, 1 / 12],
    [14, 330, 1],
  ].map(([w = 0, h = 0, by = 1]) => {
    const hand = el(clock, '', { x: cx - w / 2, y: cy - h, w, h: h + 30, r: w / 2 })
    Object.assign(hand.style, { background: '#fff', transformOrigin: `50% ${h}px` })
    return { hand, by }
  })
  el(clock, '', { x: cx - 26, y: cy - 26, w: 52, h: 52, r: 26, background: '#fff' })
  film.onFrame.push((time) => {
    if (time < CLOCK || time > AMOUNT + 1) return
    let hour = 5
    for (const [at, to] of turns) hour = mix(hour, to, between(time, at, at + 0.62))
    for (const { hand, by } of hands) hand.style.transform = `rotate(${hour * by * 360}deg)`
  })
  for (const [hour, label, group] of hours) {
    const at = (turns[hours.findIndex((one) => one[0] === hour)]?.[0] ?? 0) + 0.55
    const angle = (hour / 12) * Math.PI * 2
    const [px, py] = [cx + Math.sin(angle) * 285, cy - Math.cos(angle) * 285]
    const chip = el(clock, '', { x: px - 105, y: py - 48, w: 210, h: 96, r: 30 })
    Object.assign(chip.style, { background: '#17161f', color: '#fff' })
    words(chip, label, 60, { w: 210, y: 17, align: 'center' })
    tl.fromTo(chip, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, at)
    tl.to(chip, { scale: 0, duration: 0.2 }, (at3[2] ?? 0) + 0.15)
    cue(at, 'pop', { note: 69 + group * 5, gain: 0.9 })
  }

  // How much: eight glasses, and what one tap adds.
  const amount = door(film, 'health', AMOUNT, duration + 1, [cx, cy], 300)
  amount.style.background = '#fde6e3'
  amount.style.color = 'var(--ink)'
  const MORE = AMOUNT + 3.2
  const GOAL = MORE + 2.8
  say(film, amount, 'With an|amount, if|it has one.', AMOUNT + 0.4, {
    ...{ x: 112, y: 130, size: 136, until: MORE },
  })
  say(film, amount, 'And what|one tap|adds.', MORE, {
    x: 112,
    y: 130,
    size: 136,
    until: GOAL + 0.1,
  })
  const taps: [at: number, from: number, to: number][] = [
    ...[0, 1, 2, 3].map((n): [number, number, number] => [AMOUNT + 1.15 + n * 0.45, n, n + 1]),
    [MORE + 0.95, 4, 6],
    [MORE + 1.65, 6, 8],
  ]
  const [gx, gy, gu] = [860, 480, 226]
  for (let i = 0; i < 8; i++) {
    const [x, y] = [gx + (i % 4) * (gu + 20), gy + Math.floor(i / 4) * (gu + 20)]
    const glass = el(amount, '', { x, y, w: gu, h: gu, r: 40, background: '#fff' })
    icon(glass, 'droplets', 96, { x: 65, y: 65, color: '#f4614e' })
    const water = el(glass, '', { inset: '0', borderRadius: '40px', background: '#f4614e' })
    icon(water, 'droplets', 96, { x: 65, y: 65, color: '#27100c' })
    tl.fromTo(
      glass,
      { scale: 0 },
      { scale: 1, duration: 0.45, ease: 'pop' },
      AMOUNT + 0.4 + i * 0.04,
    )
    const at = taps.find(([, from, to]) => i >= from && i < to)?.[0] ?? AMOUNT
    // It fills from below, like a glass.
    tl.fromTo(
      water,
      { clipPath: 'inset(100% 0% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.34, ease: 'power2.out' },
      at,
    )
  }
  const steps: [at: number, value: string][] = [
    [AMOUNT + 0.5, '0'],
    ...taps.map(([at, , to]): [number, string] => [at, `${to}`]),
  ]
  const of = words(amount, 'of 8 glasses', 110, { x: gx + 290, y: 262, fontWeight: '800' })
  rise(film, of.all, AMOUNT + 0.55)
  leave(film, of.all, GOAL - 0.3)
  for (const [i, [at, value]] of steps.entries()) {
    const { all } = words(amount, value, 420, { x: gx, y: 20, ...heavy })
    rise(film, all, at + 0.03, { duration: 0.35 })
    leave(film, all, (steps[i + 1]?.[0] ?? GOAL) - (steps[i + 1] ? 0.17 : 0.3))
  }
  const pads = ['+1', '+2'].map((label, i) => {
    const pad = el(amount, '', { x: 112, y: 700, w: 300, h: 260, r: 64 })
    Object.assign(pad.style, { background: '#17161f', color: '#fff' })
    words(pad, label, 150, { w: 300, y: 50, align: 'center', fontWeight: '800' })
    const at = i ? MORE + 0.3 : AMOUNT + 0.6
    tl.fromTo(
      pad,
      { scaleX: 0 },
      { scaleX: 1, duration: i ? 0.2 : 0.4, ease: i ? 'out' : 'pop' },
      at,
    )
    return pad
  })
  if (pads[0]) tl.to(pads[0], { scaleX: 0, duration: 0.14, ease: 'power1.in' }, MORE + 0.16)
  cue(MORE + 0.2, 'tick', { note: 67, gain: 0.8 })
  for (const [i, [at]] of taps.entries()) {
    tap(film, amount, 262, 830, at, 120)
    cue(at + 0.03, 'pop', { note: [60, 62, 64, 67, 69, 72][i] ?? 60, gain: 0.8 })
  }

  // For a goal, or on its own: the app's own tiles.
  const links = door(film, null, GOAL, duration + 1, [262, 830], 260)
  links.style.background = TINT
  const PART = GOAL + 3.2
  say(film, links, 'For a goal,', GOAL + 0.4, { x: 112, y: 150, size: 156, until: PART + 0.1 })
  say(film, links, 'or on|its own.', GOAL + 1.85, { x: 112, y: 700, size: 156, until: PART + 0.1 })
  const real = (
    parent: Element,
    photo: string,
    key: string,
    [x, y, by]: [number, number, number],
    at: number,
    from: gsap.TweenVars,
  ) => {
    const piece = cut(parent, photo, key, { x, y, scale: by })
    tl.fromTo(
      piece,
      { rotate: 8, ...from },
      { x: 0, y: 0, rotate: 0, duration: 0.65, ease: 'pop' },
      at,
    )
    cue(at + 0.25, 'pop', { note: 64, gain: 0.7 })
    return piece
  }
  real(links, 'goals-cards-long', 'tile:Run 10 km', [960, 80, 3.2], GOAL + 0.4, { y: -900 })
  real(links, 'today-0', 'tile:Run', [1030, 604, 2.4], GOAL + 0.95, { x: -900, y: 500 })
  real(links, 'today-0', 'tile:Wake up', [1510, 640, 2], GOAL + 1.95, { x: 700 })

  // In a part of life: the ground turns from one to the next, and the tile with it.
  const parts: [area: Area, glyph: IconName, name: string][] = [
    ['health', 'heart-pulse', 'Health and fitness'],
    ['spiritual', 'flame', 'Spiritual'],
    ['personal', 'user', 'Personal'],
    ['mental', 'brain', 'Mental'],
  ]
  const life = door(film, 'health', PART, duration + 1, [1240, 330], 300)
  const LIST = PART + 3.2
  const pages = el(life, '', { inset: '0' })
  for (const [i, [area, glyph, title]] of parts.entries()) {
    const page = el(pages, '', { x: 0, y: i * H, w: W, h: H + 1, background: 'var(--area)' })
    page.dataset.area = area
    page.style.color = 'var(--on-area)'
    icon(page, glyph, 760, { x: 1060, y: 60, strokeWidth: '1.7' })
    words(page, title, 96, { x: 1060, y: 890, w: 780, align: 'center', fontWeight: '800' })
    if (i) {
      const at = PART + 0.55 + i * 0.5
      tl.to(pages, { y: -i * H, duration: 0.42, ease: 'glide' }, at)
      cue(at + 0.2, 'pop', { note: NOTE[area], gain: 0.8 })
    }
  }
  const mark = el(life, '', { inset: '0', color: '#fff' })
  const label = el(mark, '', { x: 100, y: 300, w: 830, h: 400, r: 70, background: '#17161f' })
  say(film, label, 'In a part|of life.', PART + 0.35, {
    x: 70,
    y: 40,
    size: 154,
    until: LIST + 0.4,
  })
  tl.fromTo(label, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, PART + 0.25)

  // The list goes by, and stops at one of its rows.
  const list = door(film, 'relationships', LIST, duration + 1, [1440, 440], 300)
  const by = 4.5
  const rowTop = 552
  const sheet = cut(list, 'habits-long', [8, 156, 374, 693], {
    ...{ x: (W - 374 * by) / 2, y: 0, scale: by, r: 0 },
  })
  sheet.style.background = '#fff'
  const stopAt = 330 - (rowTop - 156) * by
  const STOP = LIST + 1.55
  tl.fromTo(sheet, { y: 200 }, { y: stopAt, duration: 1.45, ease: 'power2.inOut' }, LIST + 0.1)
  cue(LIST + 0.1, 'sweep', { long: 1.4, gain: 0.7 })
  const cutTop = (rowTop - 156 + 2) * by
  const cutLow = (693 - (rowTop - 156) - 96) * by
  tl.fromTo(
    sheet,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
    {
      clipPath: `inset(${cutTop}px 0px ${cutLow}px 0px round 60px)`,
      ...{ duration: 0.5, ease: 'glide' },
    },
    STOP,
  )
  const PAGE = STOP + 4.1
  say(film, list, 'The last seven days.', STOP + 0.3, {
    ...{ x: 0, y: 110, w: W, align: 'center', size: 160, until: PAGE + 0.1 },
  })
  const left = (W - 374 * by) / 2
  for (const [i, [name, day]] of (
    [
      ['done', 108],
      ['not planned', 164],
      ['today, still open', 248],
    ] as const
  ).entries()) {
    const at = STOP + 1.1 + i * 0.7
    const x = left + (day - 8) * by
    const top = 330 + (639 - rowTop) * by
    const line = el(list, '', { x: x - 3, y: top, w: 6, h: 868 - top, r: 3 })
    line.style.background = '#17161f'
    tl.fromTo(line, { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.3 }, at)
    rise(
      film,
      words(list, name, 56, { x: x - 300, y: 884, w: 600, align: 'center' }).all,
      at + 0.15,
    )
    cue(at, 'tick', { note: 64 + i * 3, gain: 0.8 })
  }

  // The page of one habit: its numbers, and its month.
  const own = door(film, 'education', PAGE, duration + 1, [left + 240 * by, 560], 260)
  const FOUR = PAGE + 5
  const [mx, my, mby] = [910, 34, 2.41]
  const card = el(own, '', { x: mx, y: my, w: 374 * mby, h: 420 * mby })
  cut(card, 'habit-page-long', [8, 196, 374, 420], { x: 0, y: 0, scale: mby, r: 24 })
  tl.fromTo(card, { y: H, rotate: 5 }, { y: 0, rotate: 0, duration: 0.7 }, PAGE + 0.3)
  t = say(film, own, 'A page for|each habit.', PAGE + 0.4, { ...text, until: PAGE + 2.4 })
  const spot = ([x, y, w, h]: [number, number, number, number], at: number, until: number) => {
    const ring = el(card, '', { x: (x - 8) * mby, y: (y - 196) * mby, w: w * mby, h: h * mby })
    Object.assign(ring.style, { border: '9px solid #17161f', borderRadius: '44px' })
    tl.fromTo(
      ring,
      { scale: 1.15, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.35, ease: 'pop' },
      at,
    )
    tl.to(ring, { opacity: 0, duration: 0.15, ease: 'none' }, until)
    cue(at, 'tick', { note: 67, gain: 0.8 })
  }
  spot([12, 200, 366, 82], PAGE + 1.2, t - 0.2)
  say(film, own, 'Today and two|days back can|be changed.', t, {
    ...{ ...text, y: 270, size: 116, until: FOUR + 0.1 },
  })
  spot([13, 516, 160, 55], t + 0.5, FOUR + 0.2)

  // What becomes of its days when it is paused, ended, put away or deleted.
  const fate = door(film, null, FOUR, duration + 1, [mx + 200, my + 830], 260)
  fate.style.background = TINT
  const HOLD = 2.5
  const [vu, vg] = [212, 24]
  const vx = 112
  const vy = 630
  const group = el(fate, '', { x: 0, y: 0, w: W, h: H })
  const week = Array.from({ length: 6 }, (_, i) => {
    const tile = el(group, '', { x: vx + i * (vu + vg), y: vy, w: vu, h: vu, r: 38 })
    tile.style.background = '#fff'
    const done = el(tile, '', { inset: '0', borderRadius: '38px', background: PINK })
    icon(done, 'check', 104, { x: 54, y: 54, strokeWidth: '2.8', color: '#fff' })
    const rest = el(tile, '', { inset: '0', borderRadius: '38px', background: '#d9d7e0' })
    icon(rest, 'pause', 84, { x: 64, y: 64, color: '#5d5b6b' })
    tl.set([done, rest], { opacity: 0 }, 0)
    tl.fromTo(
      tile,
      { y: 700, rotate: 12 },
      { y: 0, rotate: 0, duration: 0.55, ease: 'pop' },
      FOUR + 0.3 + i * 0.05,
    )
    return { tile, done, rest }
  })
  const fates: [button: [number, number, number, number], meaning: string][] = [
    [[16, 671, 118, 52], 'It rests, and keeps its streak.'],
    [[142, 671, 103, 52], 'It’s over. Its past stays.'],
    [[16, 731, 131, 52], 'Put away. Restore it any time.'],
    [[155, 731, 122, 52], '30 days in the trash, then gone.'],
  ]
  const at4 = fates.map((_, i) => FOUR + 0.35 + i * HOLD)
  for (const [i, [button, meaning]] of fates.entries()) {
    const at = at4[i] ?? 0
    const until = i === 3 ? duration + 1 : at + HOLD
    const key = cut(fate, 'habit-page-long', button, { x: 112, y: 130, scale: 3.3, r: 14 })
    tl.fromTo(key, { y: -400, rotate: -6 }, { y: 0, rotate: 0, duration: 0.45, ease: 'pop' }, at)
    tl.to(key, { y: -400, duration: 0.25, ease: 'power2.in' }, until - 0.25)
    say(film, fate, meaning, at + 0.15, { x: 112, y: 370, size: 122, until })
    cue(at, 'tick', { note: 72 - i * 3, gain: 0.8 })
  }
  const [REST, OVER, AWAY, GONE] = at4 as [number, number, number, number]
  // It rests in the middle, and goes on.
  for (const [i, { done, rest, tile }] of week.entries()) {
    const at = REST + 0.6 + i * 0.24
    const face = i === 2 || i === 3 ? rest : done
    tl.to(face, { opacity: 1, duration: 0.12, ease: 'none' }, at)
    tl.fromTo(
      tile,
      { scale: 1 },
      { scale: 1.08, duration: 0.1, yoyo: true, repeat: 1, immediateRender: false },
      at,
    )
    if (face === rest) cue(at, 'tick', { note: 55, gain: 0.7 })
    else cue(at, 'pop', { note: 62 + i * 2, gain: 0.8 })
  }
  // It stops: nothing comes after it, and what was stays.
  const stop = el(group, '', { x: vx + 6 * (vu + vg), y: vy - 30, w: 16, h: vu + 60, r: 8 })
  stop.style.background = '#17161f'
  tl.fromTo(stop, { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: 'pop' }, OVER + 0.6)
  cue(OVER + 0.6, 'thud', { gain: 0.8 })
  tl.fromTo(
    week.map(({ tile }) => tile),
    { rotate: 0 },
    {
      ...{ rotate: -4, duration: 0.09, yoyo: true, repeat: 3, ease: 'sine.inOut' },
      ...{ immediateRender: false, stagger: { each: 0.03, from: 'end' } },
    },
    OVER + 0.62,
  )
  // Into the box, and out again.
  const [zx, zy] = [1586, 610]
  const [store, bin] = (['archive', 'trash-2'] as const).map((glyph) => {
    const tile = el(fate, '', { x: zx, y: zy, w: 250, h: 250, r: 60, background: '#17161f' })
    icon(tile, glyph, 130, { x: 60, y: 60, color: '#fff' })
    tl.set(tile, { scale: 0 }, 0)
    return tile
  })
  if (!store || !bin) return
  const into = (at: number, long: number) =>
    tl.to(
      group,
      {
        ...{ x: zx + 125 - 830, y: 0, scale: 0.03, opacity: 1 },
        ...{ transformOrigin: `830px ${vy + vu / 2}px`, duration: long, ease: 'power2.in' },
      },
      at,
    )
  tl.to(store, { scale: 1, duration: 0.4, ease: 'pop' }, AWAY + 0.3)
  into(AWAY + 0.65, 0.45)
  tl.to(group, { opacity: 0, duration: 0.03 }, AWAY + 1.08)
  tl.to(store, { scale: 1.15, duration: 0.09, yoyo: true, repeat: 1 }, AWAY + 1.08)
  cue(AWAY + 0.65, 'whoosh', { long: 0.45, gain: 0.6 })
  cue(AWAY + 1.1, 'thud', { gain: 0.7 })
  tl.to(group, { opacity: 1, duration: 0.03 }, AWAY + 1.75)
  tl.to(group, { x: 0, scale: 1, duration: 0.5 }, AWAY + 1.75)
  cue(AWAY + 1.75, 'pop', { note: 72 })
  tl.to(store, { scale: 0, duration: 0.2 }, AWAY + 2.35)
  // Into the trash, where it waits, and is gone.
  tl.to(bin, { scale: 1, duration: 0.4, ease: 'pop' }, GONE + 0.3)
  into(GONE + 0.7, 0.45)
  tl.to(group, { opacity: 0, duration: 0.03 }, GONE + 1.13)
  tl.to(bin, { rotate: 8, duration: 0.08, yoyo: true, repeat: 3 }, GONE + 1.13)
  cue(GONE + 0.7, 'whoosh', { long: 0.45, gain: 0.6 })
  cue(GONE + 1.15, 'thud', { gain: 0.8 })
  const left30 = words(fate, '30', 330, { x: 112, y: 560, ...heavy })
  rise(film, left30.all, GONE + 1.2)
  const [number] = left30.all
  film.onFrame.push((time) => {
    if (number) number.textContent = `${Math.round(30 * (1 - between(time, GONE + 1.7, GONE + 3)))}`
  })
  const daysLeft = words(fate, 'days left', 110, { x: 560, y: 716, fontWeight: '800' })
  rise(film, daysLeft.all, GONE + 1.3)
  tl.to(bin, { scale: 0, duration: 0.3, ease: 'power2.in' }, GONE + 3)
}
