import { type Area, clamp, door, el, type Film, NOTE, rise, tap, words } from '../kit'
import { cut } from '../photo'
import { chapter, heading, INTRO, phoneOn, say, shrink } from './kit'

export const duration = 45.4
const [W, H] = [1920, 1080]
type Box = [x: number, y: number, w: number, h: number]

/** Each question has a colour of its own, and its tile grows into the ground of the picture. */
const STEPS: Area[] = ['health', 'education', 'mental', 'personal', 'health']
/** A code as it comes by email. */
const CODE = '482157'

/** An account, five questions, and something done. */
export function build(film: Film) {
  const { tl, cue, stage } = film
  const box = chapter(film, 3, duration, [1440, 190])
  const paper = el(box, '', { inset: '0', background: 'var(--area-tint)' })
  paper.dataset.area = 'mental'

  // An account: the door of the app, then what it asks for, as large as the picture.
  const first = el(box, '', { inset: '0' })
  const start = phoneOn(film, first, { x: 1150, y: 110, w: 600, at: INTRO - 0.05 })
  start.show('signup-start', 0)
  let t = say(film, box, 'First,|an account.', INTRO + 0.3, {
    ...{ x: 120, y: 330, size: 200, until: INTRO + 2.6 },
  })
  tl.to(first, { y: H + 200, rotate: 4, duration: 0.55, ease: 'power2.in' }, t - 0.4)
  heading(film, 0, t)
  const line = { x: 120, y: 150, size: 110 }
  const huge = { x: 112, fontWeight: '800', letterSpacing: '-0.06em' }
  const MAIL = t
  t = say(film, box, 'An email and a password.', MAIL + 0.05, { ...line, until: MAIL + 3.1 })
  const mail = el(box, '', { inset: '0' })
  const address = 'ada@example.com'
  const written = words(mail, address, 208, { ...huge, y: 350 })
  const [name] = written.all
  film.onFrame.push((time) => {
    const n = Math.floor(clamp((time - MAIL - 0.35) / 1.2) * address.length + 0.001)
    if (name) name.textContent = address.slice(0, n) || ' '
  })
  for (let i = 0; i < address.length; i += 2)
    cue(MAIL + 0.35 + (i / address.length) * 1.2, 'type', { gain: 0.6 })
  for (let i = 0; i < 12; i++) {
    const dot = el(mail, '', { x: 124 + i * 138, y: 740, w: 88, h: 88, r: 44 })
    dot.style.background = 'var(--ink)'
    const at = MAIL + 1.65 + i * 0.07
    tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'pop' }, at)
    if (i % 2 === 0) cue(at, 'type', { gain: 0.6 })
  }
  tl.to(mail, { x: -W, duration: 0.5, ease: 'power2.in' }, t - 0.42)

  // The code falls into place.
  const blue = door(film, 'mental', t - 0.15, duration + 1, [960, 700], 260)
  const FALL = t + 0.55
  const side = 262
  for (const [i, digit] of [...CODE].entries()) {
    const tile = el(blue, '', { x: 114 + i * (side + 24), y: 470, w: side, h: 380, r: 48 })
    Object.assign(tile.style, { background: 'var(--bg)', color: 'var(--ink)' })
    words(tile, digit, 300, { y: 34, w: side, align: 'center', fontWeight: '800' })
    const at = FALL + i * 0.16
    tl.fromTo(
      tile,
      { y: -1000, rotate: i % 2 ? 16 : -16 },
      { y: 0, rotate: 0, duration: 0.55, ease: 'pop' },
      at,
    )
    cue(at + 0.2, 'pop', { note: 60 + i * 2, gain: 0.8, pan: i / 3 - 0.8 })
    tl.to(tile, { y: 800, duration: 0.42, ease: 'power2.in' }, FALL + 2.15 + i * 0.03)
  }
  t = say(film, blue, 'Then a code, by email.', t + 0.15, {
    ...{ ...line, y: 190, size: 150, until: FALL + 2.4 },
  })

  // Five questions. First they are the picture, then a small row that stays.
  const FIVE = t
  const middle = { x: 0, y: 150, w: W, align: 'center', size: 210 }
  t = say(film, blue, 'Five questions.', FIVE, { ...middle, until: FIVE + 2 })
  const BESIDE = t + 2.05
  say(film, blue, 'Skip what you like.', t, { ...middle, until: BESIDE + 0.15 })
  const row = el(stage, '', { x: 112, y: 880, w: 662, h: 150, r: 46, zIndex: '8' })
  row.style.background = 'var(--bg)'
  tl.fromTo(row, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, BESIDE + 0.55)
  const marks = el(stage, '', { inset: '0', zIndex: '9' })
  const small = 110 / 330
  const fills = STEPS.map((area, i) => {
    const [x, y] = [95 + i * 350, 540]
    const tile = el(marks, 'tile', { x, y, w: 330, h: 330, r: 60 })
    tile.dataset.area = area
    const faces = [el(tile, ''), el(tile, 'solid'), el(tile, 'on')]
    for (const face of [faces[0], faces[2]]) {
      if (!face) continue
      face.style.inset = '0'
      words(face, `${i + 1}`, 250, { y: 34, w: 330, align: 'center', fontWeight: '800' })
    }
    const at = FIVE + 0.1 + i * 0.12
    tl.fromTo(
      tile,
      { y: 700, rotate: i % 2 ? 18 : -18 },
      { y: 0, rotate: 0, duration: 0.55, ease: 'pop' },
      at,
    )
    cue(at + 0.15, 'pop', { note: 60 + i * 3, gain: 0.8, pan: i / 2.5 - 0.8 })
    if (i % 2) {
      const skip = FIVE + 2.4 + i * 0.12
      tl.to(tile, { y: -120, rotate: 9, duration: 0.24, ease: 'power2.out' }, skip)
      tl.to(tile, { y: 0, rotate: 0, duration: 0.45, ease: 'bounce.out' }, skip + 0.24)
      cue(skip, 'tick', { note: 72, gain: 0.7 })
    }
    tl.to(
      tile,
      {
        ...{ x: 136 + i * 126 - x, y: 900 - y, scale: small, transformOrigin: '0% 0%' },
        ...{ duration: 0.6, ease: 'glide' },
      },
      BESIDE + i * 0.03,
    )
    return (time: number) => {
      tl.to(faces.slice(1), { opacity: 1, duration: 0.16, ease: 'none' }, time)
      cue(time, 'pop', { note: NOTE[area] })
    }
  })

  /** The tile of a question grows into the ground of the picture. Its number and its words stand on the left. */
  const question = (n: number, text: string, at: number, until: number) => {
    const ground = door(
      film,
      STEPS[n - 1] ?? 'health',
      at,
      duration + 1,
      [136 + (n - 1) * 126 + 55, 955],
      110,
    )
    say(film, ground, `${n}`, at + 0.3, { x: 104, y: 60, size: 400, until })
    say(film, ground, text, at + 0.4, { x: 112, y: 500, size: 136, until })
    return ground
  }
  /** A piece of the real page on the ground, large. */
  const page = (
    ground: Element,
    photo: string,
    [px, py, w, h]: Box,
    { x, y, by, at, r = 26 }: { x: number; y: number; by: number; at: number; r?: number },
  ) => {
    const card = el(ground, '', { x, y, w: w * by, h: h * by })
    cut(card, photo, [px, py, w, h], { x: 0, y: 0, scale: by, r })
    tl.fromTo(card, { y: H, rotate: 5 }, { y: 0, rotate: 0, duration: 0.7 }, at)
    cue(at, 'whoosh', { long: 0.6, gain: 0.4 })
    return (after: string, spots: Box[], when: number, note: number) => {
      const [sx, sy, sw, sh] = spots[0] ?? [0, 0, 0, 0]
      tap(film, card, (sx + sw / 2 - px) * by, (sy + sh / 2 - py) * by, when, 110)
      for (const spot of spots) {
        const [ax, ay, aw, ah] = spot
        const piece = cut(card, after, [ax, ay, aw, ah], {
          ...{ x: (ax - px) * by, y: (ay - py) * by, scale: by, r: 0 },
        })
        tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, when)
        tl.fromTo(piece, { scale: 0.95 }, { scale: 1, duration: 0.4, ease: 'pop' }, when)
      }
      cue(when + 0.02, 'pop', { note })
    }
  }

  // One: what matters.
  const ONE = BESIDE + 0.75
  const TWO = ONE + 4.1
  const areas = question(1, 'Choose what|matters.', ONE, TWO + 0.1)
  const choose = page(areas, 'welcome-1-empty', [6, 212, 378, 440], {
    ...{ x: 990, y: 56, by: 2.2, at: ONE + 0.35 },
  })
  for (const [i, [spot, note]] of (
    [
      [[16, 222, 174, 76], NOTE.health],
      [[200, 222, 174, 76], NOTE.education],
      [[200, 480, 174, 76], NOTE.mental],
    ] as [Box, number][]
  ).entries())
    choose('welcome-1-three', [spot], ONE + 1.5 + i * 0.6, note)
  fills[0]?.(TWO - 0.35)

  // Two: one day. Halfway the app is closed, and nothing is lost.
  const day = question(2, 'Name|one goal.', TWO, TWO + 1.9)
  const BIG = TWO + 1.75
  const lead = words(day, 'One day I’ll', 270, { ...huge, y: 90 })
  rise(film, lead.all, BIG, { each: 0.1 })
  const wish = words(day, 'run 10 km', 390, { ...huge, y: 390 })
  const [r, ten, km] = wish.all
  const caret = el(day, '', { x: 0, y: 420, w: 18, h: 330, r: 9, background: 'currentColor' })
  const OFF = BIG + 1.75
  const ON = OFF + 2.05
  const text = ['run', '10', 'km']
  const places = wish.all.map((word) => word.parentElement as HTMLElement)
  film.onFrame.push((time) => {
    if (time > BIG + 12) return
    const n =
      Math.floor(clamp((time - BIG - 0.55) / 0.75) * 5 + 0.001) +
      Math.floor(clamp((time - ON - 0.75) / 0.35) * 2 + 0.001)
    let left = n
    let x = 112
    for (const [i, word] of [r, ten, km].entries()) {
      const whole = text[i] ?? ''
      const seen = Math.min(left, whole.length)
      left -= seen
      const place = places[i]
      if (!word || !place) continue
      word.style.clipPath = `inset(-20% ${seen < whole.length ? 100 - (seen / whole.length) * 100 : -20}% -30% -10%)`
      if (seen > 0) x = 112 + place.offsetLeft + (place.offsetWidth * seen) / whole.length - 6
    }
    caret.style.transform = `translateX(${x + 10}px)`
    caret.style.opacity = time > BIG + 0.3 && Math.floor(time / 0.4) % 2 === 0 ? '1' : '0'
  })
  for (let i = 0; i < 5; i++) cue(BIG + 0.55 + i * 0.15, 'type', { gain: 0.8 })
  for (let i = 0; i < 2; i++) cue(ON + 0.85 + i * 0.17, 'type', { gain: 0.8 })
  const black = el(stage, '', { inset: '0', zIndex: '10', color: '#fff' })
  const halves = [0, H / 2].map((y) =>
    el(black, '', { x: 0, y, w: W, h: H / 2 + 1, background: '#0b0a10' }),
  )
  for (const [i, half] of halves.entries()) {
    half.style.transformOrigin = i ? '50% 100%' : '50% 0%'
    tl.fromTo(half, { scaleY: 0 }, { scaleY: 1, duration: 0.16, ease: 'power2.in' }, OFF)
    tl.to(half, { scaleY: 0, duration: 0.4, ease: 'glide' }, ON)
  }
  cue(OFF + 0.12, 'thud', { gain: 0.9 })
  cue(ON, 'whoosh', { long: 0.5, gain: 0.6 })
  say(film, black, 'Closed the app halfway?', OFF + 0.35, {
    ...{ x: 0, y: 450, w: W, align: 'center', size: 160, until: ON + 0.12 },
  })
  const THREE = ON + 3.1
  say(film, day, 'It’s all still there.', ON + 0.4, { x: 850, y: 895, size: 110, until: THREE })
  fills[1]?.(THREE - 0.35)

  // Three: a small habit for it, and when.
  const FOUR = THREE + 4
  const habit = question(3, 'Add one|small habit.', THREE, FOUR + 0.1)
  const add = page(habit, 'welcome-3-choices', [6, 312, 378, 348], {
    ...{ x: 860, y: 74, by: 2.68, at: THREE + 0.35 },
  })
  add('welcome-3-chosen', [[16, 323, 358, 56]], THREE + 1.6, NOTE.health)
  add(
    'welcome-3-chosen',
    [
      [16, 553, 175, 44],
      [199, 605, 175, 44],
    ],
    THREE + 2.6,
    NOTE.mental,
  )
  fills[2]?.(FOUR - 0.35)

  // Four: do it.
  const now = question(4, 'Do it once,|if you like.', FOUR, FOUR + 3)
  const [x, y, by] = [960, 84, 2.36]
  const card = el(now, '', { x, y, w: 358 * by, h: 384 * by })
  cut(card, 'welcome-4-before', [16, 187, 358, 384], { x: 0, y: 0, scale: by, r: 22 })
  tl.fromTo(card, { y: H, rotate: 5 }, { y: 0, rotate: 0, duration: 0.7 }, FOUR + 0.35)
  const FULL = FOUR + 2.9
  const heart: [number, number] = [x + 179 * by, y + 192 * by]
  tap(film, now, ...heart, FULL, 130)
  tl.to(card, { scale: 0.96, duration: 0.09 }, FULL - 0.06)
  cue(FULL, 'pop', { note: NOTE.health, gain: 1.2 })
  fills[3]?.(FULL)

  // Five: the colour leaves the tile and fills everything, as it does in the app.
  const TODAY = FULL + 4.1
  const full = door(film, 'health', FULL + 0.04, duration + 1, heart, 700)
  const end = phoneOn(film, full, { x: 1190, y: 120, w: 540, at: FULL + 0.35 })
  end.show('welcome-5-done', 0)
  cue(FULL + 1, 'shine')
  fills[4]?.(FULL + 1.2)
  say(film, full, 'It ends with|something|done.', FULL + 0.55, {
    ...{ x: 112, y: 240, size: 178, until: TODAY + 0.1 },
  })
  end.near([16, 190, 358, 380], FULL + 1.3, { zoom: 1.35, to: [1420, 560] })
  end.lift([16, 500, 118, 44], FULL + 2, TODAY - 0.5, { by: 1.35, dx: -20, dy: 20 })
  end.lift([142, 500, 114, 44], FULL + 2.2, TODAY - 0.4, { by: 1.35, dx: 40, dy: 20 })
  end.tap([16, 708, 358, 52], TODAY - 0.1)

  // It becomes the first tile of Today.
  tl.to([marks, row], { y: 300, duration: 0.4, ease: 'power2.in' }, TODAY - 0.4)
  const last = el(stage, '', { inset: '0', opacity: '0', background: 'var(--area-tint)' })
  last.dataset.area = 'personal'
  stage.insertBefore(last, full)
  tl.set(last, { opacity: 1 }, FULL + 0.8)
  const phone = phoneOn(film, last, { x: 1110, y: 90, w: 640 })
  phone.show('today-after-welcome', 0)
  shrink(film, full, TODAY, phone.where('tile:Walk around the block', TODAY), { r: 32 })
  tl.to(end.box, { opacity: 0, duration: 0.2, ease: 'none' }, TODAY)
  t = say(film, last, 'And this is|your Today.', TODAY + 0.5, {
    ...{ x: 112, y: 330, size: 176, until: TODAY + 2.7 },
  })
  phone.near([16, 20, 358, 380], TODAY + 0.8, { zoom: 1.18, to: [1420, 520], long: 1.4 })
  say(film, last, 'See it again|from Settings.', t, {
    ...{ x: 112, y: 340, size: 150, until: duration + 1 },
  })
}
