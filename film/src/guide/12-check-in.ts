import { el, type Film, icon, leave, rise, words } from '../kit'
import { cut } from '../photo'
import { chapter, float, fly, head, INTRO, phoneOn, say } from './kit'

export const duration = 35.9

const NIGHT = '#121118'
const DAWN = '#fff6df'
type Spot = [x: number, y: number, w: number, h: number]

/** Two short looks at the day: what matters in the morning, and how it was in the evening. */
export function build(film: Film) {
  const { tl, cue, W, H } = film
  const box = chapter(film, 12, duration, [1180, 650])
  float(film, box)

  // The ground is the time of day.
  const grounds = [DAWN, NIGHT, DAWN, NIGHT].map((background) => {
    const ground = el(box, '', { inset: '-40px', background })
    ground.style.opacity = '0'
    return ground
  })
  const ground = (i: number, at: number, from: string) => {
    const one = grounds[i]
    if (!one) return
    tl.set(one, { opacity: 1 }, at)
    tl.fromTo(
      one,
      { clipPath: from },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.65, ease: 'swoop' },
      at,
    )
    cue(at, 'whoosh', { long: 0.6, gain: 0.5 })
  }

  // Morning and evening, side by side.
  let t = INTRO + 0.05
  const halves = [
    ['Morning:|what matters.', 'sun', 'var(--area)', 'var(--on-area)', 74],
    ['Evening:|how it was.', 'moon', NIGHT, '#fff', 57],
  ] as const
  const sides = halves.map(([text, glyph, background, color, note], i) => {
    const side = el(box, '', { x: i ? 960 : -40, y: -40, w: 1000, h: H + 80, background, color })
    side.dataset.area = 'education'
    const at = t + i * 1.15
    tl.fromTo(side, { yPercent: i ? 100 : -100 }, { yPercent: 0, duration: 0.6 }, at)
    const sign = icon(side, glyph, 250, { x: i ? 110 : 150, y: 230 })
    tl.fromTo(
      sign,
      { scale: 0, rotate: -60 },
      { scale: 1, rotate: 0, duration: 0.7, ease: 'pop' },
      at + 0.35,
    )
    const said = words(side, text, 128, {
      ...{ x: i ? 110 : 150, y: 560, lineHeight: '1.04' },
      ...{ fontWeight: '800', letterSpacing: '-0.05em' },
    })
    rise(film, said.all, at + 0.4)
    leave(film, said.all, t + 3.6)
    cue(at + 0.1, 'whoosh', { long: 0.5, gain: 0.5, pan: i - 0.5 })
    cue(at + 0.4, 'pop', { note })
    return side
  })
  head(film, 0, t)

  // Morning: up to three tasks that matter.
  t += 3.9
  ground(0, t - 0.05, `inset(40px ${W / 2 + 40}px 41px 0px round 0px)`)
  tl.to(sides, { opacity: 0, duration: 0.2, ease: 'none' }, t + 0.05)
  const phone = phoneOn(film, box, { x: 1100, y: 110, w: 640, at: t })
  phone.show('morning-card', 0)
  // On the dark ground its edge would be lost.
  phone.box.style.outline = '3px solid #302e3c'
  phone.near('card:Check-in', t + 0.75, { zoom: 1.4, to: [1400, 420], long: 0.8 })
  const left = { x: 116, y: 390, size: 150 }
  let s = say(film, box, 'It asks you|once.', t + 0.35, { ...left, until: t + 2.9 })
  phone.tap('card:Check-in', s - 0.65)
  phone.show('morning-open', s - 0.45, 'up')
  phone.near([16, 540, 358, 190], s + 0.1, { zoom: 1.5, to: [1400, 500], long: 0.7 })
  t = say(film, box, 'Choose up|to three.', s, { ...left, until: s + 2.8 })
  const stars: Spot[] = [
    [16, 549, 358, 56],
    [16, 605, 358, 56],
  ]
  for (const [i, spot] of stars.entries()) {
    const at = s + 1.05 + i * 0.6
    phone.tap([20, spot[1] + 12, 32, 32], at)
    phone.change('morning-chosen', [spot], at)
    cue(at + 0.03, 'pop', { note: 74 + i * 5 })
  }
  phone.change('morning-chosen', [[16, 730, 358, 34]], s + 1.05)
  phone.show('today-starred', t - 0.3)
  phone.scroll(159, t - 0.28, 0.1)
  phone.near([16, 640, 358, 230], t - 0.1, { zoom: 1.45, to: [1400, 560] })
  s = say(film, box, 'They get a star|and go first.', t, { ...left, size: 116, until: t + 3 })
  phone.lift('row:Buy running shoes', t + 0.9, s - 0.3, { by: 1.07 })
  phone.lift('row:Renew my library card', t + 1.1, s - 0.3, { by: 1.07 })

  // The day goes by.
  t = s
  ground(1, t - 0.2, `inset(${H + 40}px 1px 40px 2px round 0px)`)
  phone.near([16, 640, 358, 230], t - 0.35, { zoom: 1.45, to: [1400, 3000], long: 0.6 })
  const night = { ...left, color: '#fff' }
  const ask = say(film, box, 'How was today?', t + 0.35, {
    ...{ x: 0, y: 190, w: W, align: 'center', size: 170, color: '#fff', until: t + 2.6 },
  })
  // The five faces, as large as they can be.
  const face = (i: number): Spot => [31.7 + i * 66.2, 188, 61, 69]
  const wide = 290
  const gap = 36
  const first = (W - 5 * wide - 4 * gap) / 2
  const faces = [0, 1, 2, 3, 4].map((i) => {
    const x = first + i * (wide + gap)
    const at = t + 0.55 + i * 0.09
    cue(at + 0.2, 'tick', { note: 62 + i * 2, gain: 0.7, pan: i / 2 - 1 })
    const move = { from: [x, H + 100, wide], to: [x, 470, wide], at, long: 0.6 }
    return fly(film, box, 'evening-card', face(i), move, {
      r: 13,
      ease: 'out',
      turn: i * 4 - 8,
      quiet: true,
    })
  })
  s = say(film, box, 'One tap is enough.', ask, {
    ...{ x: 0, y: 190, w: W, align: 'center', size: 170, color: '#fff', until: ask + 2.6 },
  })
  const TAP = ask + 0.95
  const good = faces[3]
  if (good) {
    const big = wide / 61
    const chosen = cut(good, 'evening-face', face(3), { x: 0, y: 0, scale: big, r: 13 })
    tl.fromTo(chosen, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, TAP)
    const dot = el(good, 'tap', { x: 90, y: 110, w: 110, h: 110 })
    tl.fromTo(dot, { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2 }, TAP - 0.22)
    tl.to(dot, { scale: 1.9, opacity: 0, duration: 0.4 }, TAP + 0.06)
    tl.to(good, { outline: '6px solid #fff', duration: 0.05 }, TAP)
    tl.to(good, { scale: 1.12, x: -17, y: -20, duration: 0.45, ease: 'pop' }, TAP + 0.02)
    cue(TAP, 'tap')
    cue(TAP + 0.03, 'pop', { note: 74 })
  }
  for (const [i, one] of faces.entries()) {
    if (i !== 3) tl.to(one, { opacity: 0.35, duration: 0.25, ease: 'none' }, TAP + 0.05)
    tl.to(one, { y: 800, duration: 0.45, ease: 'power2.in' }, s - 0.4 + (i % 3) * 0.04)
  }

  // Two lines more, if there is something to say.
  t = s
  phone.show('evening-face', t - 0.6, 'cut')
  phone.near([16, 290, 358, 250], t - 0.25, { zoom: 1.45, to: [1400, 540], long: 0.85 })
  const [win, better]: Spot[] = [
    [24, 300, 342, 84],
    [24, 392, 342, 84],
  ]
  if (!win || !better) return
  s = say(film, box, 'One win.', t + 0.25, { ...night, y: 460, size: 170, until: t + 2.2 })
  phone.lift(win, t + 0.75, s - 0.1, { by: 1.06, r: 14 })
  t = say(film, box, 'One thing|to do better.', s, { ...night, size: 130, until: s + 2.6 })
  phone.lift(better, s + 0.3, t - 0.5, { by: 1.06, r: 14 })
  phone.tap('button:Done', t - 0.35)

  // It comes back the next morning.
  phone.show('evening-done', t - 0.15)
  phone.near([16, 120, 358, 300], t - 0.1, { zoom: 1.45, to: [1400, 540], long: 0.7 })
  s = say(film, box, 'Then it’s one|quiet line.', t + 0.05, { ...night, size: 130, until: t + 2.5 })
  phone.lift([16, 132, 358, 60], t + 0.7, s - 0.2, { by: 1.1 })
  t = s
  ground(2, t - 0.2, `inset(${H + 40}px 1px 40px 2px round 0px)`)
  phone.show('next-morning', t - 0.05, 'push')
  phone.near('card:Check-in', t + 0.1, { zoom: 1.5, to: [1400, 420], long: 0.8 })
  s = say(film, box, 'Next morning|it reminds you.', t + 0.1, { ...left, size: 124, until: t + 3 })
  phone.lift([16, 132, 358, 120], t + 1, s - 0.2, { by: 1.07 })

  // It can always be put away.
  t = s
  const { scale, glass } = phone
  const under = el(glass, '', { inset: '0', overflow: 'hidden' })
  under.style.opacity = '0'
  const cover = { x: 0, y: 126 * scale, w: 390 * scale, h: 700 * scale }
  el(under, '', { ...cover, background: 'var(--bg)' })
  const list = cut(under, 'next-morning', [0, 246, 390, 598], { scale, r: 0 })
  const away = cut(under, 'next-morning', 'card:Check-in', { scale })
  const CLOSE = t + 1.05
  tl.set(under, { opacity: 1 }, CLOSE - 0.02)
  phone.tap([336, 146, 32, 32], CLOSE)
  tl.to(away, { opacity: 0, scale: 0.94, duration: 0.18, ease: 'none' }, CLOSE)
  tl.to(list, { y: -120 * scale, duration: 0.45 }, CLOSE + 0.1)
  s = say(film, box, 'Not now?|Put it away.', t, { ...left, size: 140, until: t + 2.6 })

  // And when a line isn't enough, the journal is one tap away.
  t = s
  ground(3, t - 0.2, `inset(${H + 40}px 1px 40px 2px round 0px)`)
  phone.show('evening-face', t - 0.15, 'back')
  phone.near('button:Write more', t - 0.05, { zoom: 2, to: [1180, 650], long: 0.8 })
  say(film, box, 'More|to say?', t + 0.1, { ...night, size: 170, y: 360, until: null })
  phone.tap('button:Write more', t + 1.7)
}
