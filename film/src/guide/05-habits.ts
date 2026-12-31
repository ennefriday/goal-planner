import { chance, clamp, el, type Film, icon, leave, NOTE, rise, words } from '../kit'
import { cut } from '../photo'
import { caption, chapter, INTRO, letters, phoneOn, say } from './kit'

export const duration = 56
const [W, H] = [1920, 1080]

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
  const box = chapter(film, 5, duration, [1470, 300])
  const text = { x: 120, y: 380, size: 140 }

  // Only a name.
  const phone = phoneOn(film, box, { x: 1190, y: 120, w: 540, at: INTRO - 0.05 })
  phone.show('habit-new-empty', 0)
  letters(film, phone, [40, 408, 68, 26], INTRO + 1.7, 8, { each: 0.12 })
  phone.near([24, 330, 342, 130], INTRO + 0.35, { zoom: 2.3, to: [960, 440], long: 1.1 })
  let t = caption(film, box, 'A habit only needs a name.', INTRO + 1, {
    until: INTRO + 4.4,
    size: 76,
  })

  // How often, first in the app, then on four weeks of tiles.
  phone.near([24, 330, 342, 420], t - 0.3, { zoom: 1.35, to: [1400, 580] })
  phone.tap([24, 474, 342, 42], t + 0.65)
  phone.show('habit-new-often', t + 0.8)
  phone.near([24, 300, 342, 220], t + 0.9, { zoom: 1.5, to: [1400, 560] })
  t = say(film, box, 'How often?|Five ways.', t + 0.1, { ...text, until: t + 3 })
  phone.move(t - 0.3, { y: 1300, turn: 8, long: 0.6 })
  const each = 1.95
  const START = t + 0.25
  const END = START + each * WAYS.length
  const u = 148
  const gap = 18
  const [ox, oy] = [W - 100 - 7 * u - 6 * gap, 250]
  const tags = DAYS.map((day, i) => {
    const { box: tag } = words(box, day, 40, {
      ...{ x: ox + i * (u + gap), y: oy - 66, w: u, align: 'center', color: 'var(--muted)' },
    })
    return tag
  })
  tl.fromTo(tags, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, START - 0.1)
  const days = Array.from({ length: 28 }, (_, i) => {
    const [c, r] = [i % 7, Math.floor(i / 7)]
    const [x, y] = [ox + c * (u + gap), oy + r * (u + gap)]
    const tile = el(box, 'tile', { x, y, w: u, h: u, r: u * 0.16 })
    tile.dataset.area = 'relationships'
    const solid = el(tile, 'solid')
    const on = el(tile, 'on')
    icon(on, 'check', 74, { x: 37, y: 37, strokeWidth: '2.6' })
    tl.fromTo(
      tile,
      { y: H - y + 60, rotate: chance(i) * 40 - 20 },
      { y: 0, rotate: 0, duration: 0.6 },
      START - 0.35 + (c + r) * 0.02,
    )
    tl.to(
      tile,
      { y: H - y + 60, rotate: chance(i + 50) * 40 - 20, duration: 0.45, ease: 'power2.in' },
      END - 0.3 + (c + 3 - r) * 0.015,
    )
    return { tile, solid, on, wait: (c + r) * 0.035 }
  })
  tl.to(tags, { opacity: 0, duration: 0.2, ease: 'none' }, END - 0.3)
  cue(START - 0.35, 'whoosh', { long: 0.7, gain: 0.5 })
  cue(END - 0.3, 'whoosh', { long: 0.6, gain: 0.5 })
  film.onFrame.push((time) => {
    if (time < START - 0.5 || time > END + 0.5) return
    for (const [i, { solid, on, wait }] of days.entries()) {
      let full = 0
      let since = 9
      for (const [way, [, , asks]] of WAYS.entries()) {
        const at = START + way * each + 0.25 + wait
        const before = way > 0 && (WAYS[way - 1]?.[2](i) ?? false)
        if (time < at) break
        const share = clamp((time - at) / 0.16)
        full = asks(i) ? (before ? 1 : share) : before ? 1 - share : 0
        if (asks(i) && !before) since = time - at
      }
      solid.style.opacity = on.style.opacity = `${full}`
      const pop = since < 0.5 ? 1 + 0.12 * Math.sin((since / 0.5) * Math.PI) * (1 - since) : 1
      solid.style.transform = on.style.transform = `scale(${pop})`
    }
  })
  for (const [i, [name, more, asks]] of WAYS.entries()) {
    const at = START + i * each
    say(film, box, name, at + 0.1, { x: 100, y: 360, size: 138, until: at + each + 0.1 })
    if (more) say(film, box, more, at + 0.35, { x: 106, y: 690, size: 48, until: at + each + 0.1 })
    let n = 0
    for (let day = 0; day < 28 && n < 5; day++)
      if (asks(day) && day % (i === 0 ? 5 : 1) === 0 && (i === 0 || !WAYS[i - 1]?.[2](day)))
        cue(at + 0.27 + ((day % 7) + Math.floor(day / 7)) * 0.035, 'pop', {
          note: NOTE.relationships + n++ * 2,
          gain: 0.55,
        })
  }

  // When, how much, and for what.
  t = END
  phone.show('habit-new-time', t - 0.5, 'cut')
  phone.near([24, 360, 342, 210], t - 0.1, { zoom: 1.55, to: [520, 560] })
  phone.lift('button:Another time', t + 1.4, t + 3.1, { by: 1.2, dx: 20 })
  t = say(film, box, 'At a time,|at several,|or any time.', t + 0.55, {
    ...{ ...text, x: 1080, y: 300, until: t + 3.7 },
  })
  const low = { size: 76 }
  phone.show('habit-new-amount', t - 0.1)
  phone.near([24, 325, 342, 130], t - 0.2, { zoom: 2.3, to: [960, 400], long: 1 })
  t = caption(film, box, 'With an amount, if it has one.', t + 0.3, { ...low, until: t + 3 })
  phone.near([24, 555, 342, 110], t - 0.3, { zoom: 2.3, to: [960, 560], long: 0.8 })
  t = caption(film, box, 'And what one tap adds.', t + 0.1, { ...low, until: t + 2.5 })
  phone.show('habit-new-area', t - 0.1)
  phone.near([24, 380, 342, 250], t - 0.1, { zoom: 1.35, to: [1400, 480], long: 0.8 })
  phone.lift([16, 448, 358, 40], t + 0.7, t + 2.5, { by: 1.15 })
  t = say(film, box, 'For a goal,|or on its own.', t + 0.2, { ...text, size: 126, until: t + 2.9 })
  phone.scroll(181, t - 0.1, 0.7)
  phone.near([24, 565, 342, 300], t + 0.35, { zoom: 2.05, to: [960, 420], long: 0.8 })
  t = caption(film, box, 'In a part of life.', t + 0.5, { ...low, until: t + 3 })
  phone.tap([24, 765, 118, 44], t - 1.4)

  // The list. One of its rows, large.
  phone.show('habits-long', t)
  phone.near(null, t, { long: 0.6 })
  phone.move(t + 0.05, { x: 690, y: 90, long: 0.7 })
  const ROW = t + 1.2
  const scale = 4.6
  const [x, y] = [(W - 358 * scale) / 2, 330]
  const rx = 690 + 540 * 0.028 + 16 * phone.scale
  const small = phone.scale / scale
  const row = cut(box, 'habits-long', [16, 556, 358, 92], { x, y, scale, r: 14 })
  Object.assign(row.style, { transformOrigin: '0% 0%', background: 'var(--bg)' })
  const top = 90 + 540 * 0.028 + 556 * phone.scale
  tl.fromTo(
    row,
    { x: rx - x, y: top - y, scale: small },
    { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'glide' },
    ROW,
  )
  tl.fromTo(row, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, ROW)
  phone.move(ROW, { x: 690, y: 1300, long: 0.6 })
  cue(ROW, 'whoosh', { long: 0.7, gain: 0.5 })
  const GONE = ROW + 5.2
  say(film, box, 'The last seven days.', ROW + 0.55, {
    ...{ x: 0, y: 130, w: W, align: 'center', size: 140, until: GONE },
  })
  const under = y + (624 - 556) * scale
  for (const [i, [label, day, from]] of (
    [
      ['done', 108, 66],
      ['not planned', 164, 26],
      ['today, still open', 248, 66],
    ] as const
  ).entries()) {
    const at = ROW + 1.4 + i * 0.75
    const lx = x + (day - 16) * scale
    const line = el(box, '', {
      ...{ x: lx - 2, y: under + from, w: 4, h: 200 - from, r: 2, background: 'var(--ink)' },
      transformOrigin: '50% 0%',
    })
    tl.fromTo(line, { scaleY: 0 }, { scaleY: 1, duration: 0.3 }, at)
    const { all } = words(box, label, 50, { x: lx - 300, y: under + 214, w: 600, align: 'center' })
    rise(film, all, at + 0.15)
    leave(film, all, GONE - 0.5)
    tl.to(line, { scaleY: 0, duration: 0.25, ease: 'power2.in' }, GONE - 0.45)
    cue(at, 'tick', { note: 64 + i * 3, gain: 0.7 })
  }
  tl.to(row, { x: -W, duration: 0.55, ease: 'power2.in' }, GONE - 0.4)

  // The page of one habit.
  t = GONE
  phone.show('habit-page-long', t - 0.8, 'cut')
  phone.move(t - 0.4, { x: 1190, y: 120 })
  phone.near([16, 80, 358, 300], t + 0.5, { zoom: 1.25, to: [1410, 520] })
  phone.lift([16, 204, 358, 74], t + 1.2, t + 2.5, { by: 1.12 })
  t = say(film, box, 'A page for|each habit.', t + 0.1, { ...text, until: t + 2.6 })
  phone.near([16, 420, 358, 160], t - 0.1, { zoom: 1.45, to: [1400, 560] })
  phone.lift([16, 520, 154, 48], t + 0.9, t + 2.8, { by: 1.2, dx: 24 })
  t = say(film, box, 'Today and two|days back can|be changed.', t + 0.1, {
    ...{ ...text, y: 310, size: 122, until: t + 3 },
  })

  // Four ways to stop, from the lightest to the last.
  phone.near([16, 640, 358, 160], t - 0.2, { zoom: 1.4, to: [1400, 560], long: 0.7 })
  const FOUR = t + 0.6
  phone.move(FOUR, { y: 1300, long: 0.7 })
  const big = 2.75
  for (const [i, [[bx, by, bw, bh], meaning]] of (
    [
      [[16, 671, 118, 52], 'It rests, and keeps its streak.'],
      [[142, 671, 103, 52], 'It’s over. Its past stays.'],
      [[16, 731, 131, 52], 'Put away. Restore it any time.'],
      [[155, 731, 122, 52], '30 days in the trash, then gone.'],
    ] as const
  ).entries()) {
    const [bigX, bigY] = [120, 210 + i * 195]
    const button = cut(box, 'habit-page-long', [bx, by, bw, bh], {
      ...{ x: bigX, y: bigY, scale: big, r: 14 },
    })
    // From where it is on the phone, which is close at that moment.
    const s = phone.scale * 1.4
    const fromX = 1400 + (bx - 195) * s
    const fromY = 560 + (by - 720) * s
    button.style.transformOrigin = '0% 0%'
    tl.fromTo(button, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, FOUR)
    tl.fromTo(
      button,
      { x: fromX - bigX, y: fromY - bigY, scale: s / big },
      { x: 0, y: 0, scale: 1, duration: 0.75, ease: 'glide' },
      FOUR + i * 0.06,
    )
    const at = FOUR + 0.8 + i * 1.5
    const said = words(box, meaning, 84, { x: 560, y: bigY + 18, letterSpacing: '-0.04em' })
    rise(film, said.all, at, { each: 0.05 })
    tl.to(button, { scale: 1.06, duration: 0.12, ease: 'power2.out' }, at - 0.05)
    tl.to(button, { scale: 1, duration: 0.35, ease: 'pop' }, at + 0.07)
    cue(at, 'tick', { note: 72 - i * 4, gain: 0.8 })
  }
  cue(FOUR, 'whoosh', { long: 0.8, gain: 0.5 })
}
