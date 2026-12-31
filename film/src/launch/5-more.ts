import { chance, door, el, type Film, icon, rise, tap, words } from '../kit'
import { on } from './voice'

/** Four quick pictures: a reminder, a streak, a private page, and how far it went. */
export function more(film: Film) {
  const { tl, W, H, pick, cue } = film
  const size = pick(138, 158)
  const said = (box: Element, text: string, at: number[]) => {
    const line = words(box, text, size, {
      ...{ x: pick(120, 0), y: pick(H - 96 - size * 1.04 * text.split('|').length, 210) },
      ...{ w: pick(1700, W), align: pick('left', 'center'), lineHeight: '1.0' },
      ...{ fontWeight: '800', letterSpacing: '-0.055em' },
    })
    rise(film, line.all, at, { duration: 0.5 })
  }

  // It reminds you.
  const ONE = on('It') - 0.16
  const TWO = on('keeps') - 0.2
  const first = door(
    film,
    'mental',
    ONE,
    TWO + 0.6,
    pick([1310, 540], [540, 1350]) as [number, number],
  )
  said(first, pick('It reminds you.', 'It reminds|you.'), [on('It'), on('reminds'), on('you')])
  const cw = pick(1060, 960)
  const card = el(first, '', {
    ...{ x: (W - cw) / 2, y: pick(196, 850), w: cw, h: 400, r: 64 },
    ...{ background: '#fff', color: '#17161f', boxShadow: '0 40px 80px rgb(12 29 36 / 0.25)' },
  })
  const logo = el(card, '', { x: 56, y: 56, w: 62, h: 62 })
  for (const [i, colour] of ['#f4614e', '#ff9d8f', '#6a57a3', '#3d2587'].entries())
    el(logo, '', {
      x: (i % 2) * 34,
      y: Math.floor(i / 2) * 34,
      w: 28,
      h: 28,
      r: 8,
      background: colour,
    })
  const line = { letterSpacing: '-0.015em' }
  words(card, 'Goalwren · now', 40, { x: 144, y: 66, color: '#5d5b6b', ...line })
  words(card, 'Run', 72, { x: 56, y: 146, fontWeight: '800' })
  words(card, 'It’s time.', 48, { x: 56, y: 226, color: '#5d5b6b', ...line })
  words(card, 'Done', 44, { x: 56, y: 314, ...line })
  words(card, 'Snooze 10 min', 44, { x: 220, y: 314, ...line })
  const IN = ONE + 0.3
  tl.fromTo(card, { y: -620, rotate: -4 }, { y: 0, rotate: 0, duration: 0.62, ease: 'pop' }, IN)
  cue(IN + 0.18, 'shine', { gain: 0.9 })
  const bell = icon(first, 'bell', pick(150, 170), { x: (W + cw) / 2 - 90, y: pick(130, 770) })
  bell.style.strokeWidth = '2.2'
  tl.fromTo(bell, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, IN + 0.24)
  tl.fromTo(
    bell,
    { rotate: 0 },
    {
      rotate: 18,
      duration: 0.08,
      yoyo: true,
      repeat: 7,
      ease: 'sine.inOut',
      transformOrigin: '50% 10%',
    },
    IN + 0.4,
  )
  tap(film, card, 106, 338, TWO - 0.1, 110)

  // It keeps your streaks.
  const THREE = on('holds') - 0.2
  const second = door(film, 'education', TWO, THREE + 0.6, [
    (W - cw) / 2 + 106,
    pick(196, 850) + 338,
  ])
  said(second, pick('Keeps your streaks.', 'Keeps your|streaks.'), [
    on('keeps'),
    on('your', 2),
    on('streaks'),
  ])
  const huge = pick(620, 640)
  const digits = [38, 39, 40, 41, 42]
  const reel = el(second, '', {
    x: pick(120, 60),
    y: pick(40, 640),
    w: pick(900, W - 120),
    h: huge * 1.02,
    overflow: 'hidden',
  })
  const strip = el(reel, '', { w: pick(900, W - 120), h: huge * digits.length })
  for (const [i, n] of digits.entries())
    words(strip, `${n}`, huge, {
      y: i * huge * 1.02,
      w: pick(900, W - 120),
      align: pick('left', 'center'),
      fontWeight: '800',
      letterSpacing: '-0.07em',
    })
  tl.fromTo(strip, { y: 0 }, { y: -4 * huge * 1.02, duration: 0.95, ease: 'glide' }, TWO + 0.2)
  for (let i = 1; i <= 4; i++) cue(TWO + 0.38 + i * 0.13, 'tick', { note: 66 + i * 2, gain: 0.8 })
  const flame = icon(second, 'flame', pick(330, 300), {
    x: pick(960, (W - 300) / 2),
    y: pick(180, 1290),
  })
  flame.style.fill = 'currentColor'
  tl.fromTo(
    flame,
    { scale: 0, rotate: -20 },
    { scale: 1, rotate: 0, duration: 0.5, ease: 'pop', transformOrigin: '50% 100%' },
    TWO + 0.78,
  )
  tl.fromTo(
    flame,
    { scaleY: 1 },
    {
      scaleY: 1.13,
      duration: 0.11,
      yoyo: true,
      repeat: 3,
      ease: 'sine.inOut',
      immediateRender: false,
    },
    TWO + 1.2,
  )
  words(second, 'days in a row', pick(76, 80), {
    x: pick(1330, 0),
    y: pick(420, 1640),
    w: pick(520, W),
    align: pick('left', 'center'),
    letterSpacing: '-0.03em',
  })
  cue(TWO + 0.95, 'pop', { note: 74, gain: 1.1 })

  // It holds your private journal.
  const FOUR = on('and', 2) - 0.2
  const third = door(
    film,
    'spiritual',
    THREE,
    FOUR + 0.6,
    pick([1125, 345], [540, 1440]) as [number, number],
  )
  said(third, pick('Holds your private journal.', 'Holds your|private|journal.'), [
    on('holds'),
    on('your', 3),
    on('private'),
    on('journal'),
  ])
  const entry = pick(
    'Nearly skipped the run today.|Went anyway, slowly.|Tomorrow I’ll put my shoes|by the door.',
    'Nearly skipped|the run today.|Went anyway,|slowly. Tomorrow|I’ll put my shoes|by the door.',
  )
  const letters = pick(118, 116)
  const page = words(third, entry, letters, {
    x: pick(120, 84),
    y: pick(110, 860),
    lineHeight: '1.36',
    fontWeight: '600',
    letterSpacing: '-0.03em',
  })
  for (const word of page.all) (word.parentElement as HTMLElement).style.overflow = 'visible'
  for (const [i, word] of page.all.entries()) {
    const outer = word.parentElement as HTMLElement
    const lid = el(outer, '', { inset: '0.16em 0.04em 0.1em 0.04em' })
    Object.assign(lid.style, { position: 'absolute', borderRadius: '0.18em' })
    lid.style.background =
      ['#6a57a3', '#8f7cc9', '#4b329a'][Math.floor(chance(i + 40) * 3)] ?? '#6a57a3'
    const t = THREE + 0.5 + i * 0.03
    tl.fromTo(
      lid,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.24, ease: 'out', transformOrigin: '0% 50%' },
      t,
    )
    if (i % 3 === 0) cue(t, 'tick', { note: 57 + (i % 4) * 3, gain: 0.4 })
  }
  const lock = el(third, '', {
    x: pick(1520, 400),
    y: pick(170, 1130),
    w: pick(270, 280),
    h: pick(270, 280),
    r: 60,
    background: '#fff',
  })
  const key = icon(lock, 'lock', pick(140, 146), { x: 65, y: 63 })
  key.style.color = '#3d2587'
  tl.fromTo(
    lock,
    { scale: 0, rotate: 16 },
    { scale: 1, rotate: 0, duration: 0.45, ease: 'pop' },
    on('journal') - 0.1,
  )
  cue(on('journal'), 'thud', { gain: 0.8 })

  // How far you've come: the goal's own line, as its page draws it.
  const END = on('On') - 0.24
  const fourth = door(
    film,
    'health',
    FOUR,
    END + 0.02,
    pick([1655, 305], [540, 1270]) as [number, number],
  )
  said(fourth, pick('Shows how far you’ve come.', 'Shows how far|you’ve come.'), [
    ...[on('shows'), on('how'), on('far'), on("you've", 1), on('come')],
  ])
  const [gw, gh] = [pick(1680, 960), pick(520, 640)]
  const [gx, gy] = [(W - gw) / 2, pick(230, 980)]
  // Day by day from the start of the goal to today.
  const line53 = [0, 0, 6, 6, 9, 9, 13, 20, 20, 24, 31, 31, 38, 43, 48, 53]
  const points = line53.map((n, i) => [(i / (line53.length - 1)) * gw, gh - (n / 60) * gh] as const)
  const path = points.map(([x, y], i) => (i ? `H${x} V${y}` : `M${x} ${y}`)).join(' ')
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', `0 0 ${gw} ${gh}`)
  Object.assign(svg.style, {
    left: `${gx}px`,
    top: `${gy}px`,
    width: `${gw}px`,
    height: `${gh}px`,
    overflow: 'visible',
  })
  svg.innerHTML = `<path d="${path} V${gh} H0 Z" fill="#27100c" opacity=".14"/><path d="${path}" fill="none" stroke="#27100c" stroke-width="14" stroke-linejoin="round"/>`
  fourth.append(svg)
  const DRAW = FOUR + 0.28
  const LONG = on('come') + 0.1 - DRAW
  const dot = el(fourth, '', { x: gx - 30, y: gy - 30, w: 60, h: 60, r: 30, background: '#27100c' })
  const [per] = words(fourth, '53%', pick(210, 190), {
    x: gx,
    y: gy - pick(110, 40),
    fontWeight: '800',
    letterSpacing: '-0.055em',
  }).all
  words(fourth, 'Run 10 km', pick(64, 62), {
    x: gx + 8,
    y: gy + pick(100, 160),
    letterSpacing: '-0.03em',
  })
  film.onFrame.push((time) => {
    if (time < FOUR || time > END + 0.1) return
    const t = Math.min(1, Math.max(0, (time - DRAW) / LONG))
    const at = (1 - (1 - t) ** 2.2) * (line53.length - 1)
    const i = Math.min(line53.length - 2, Math.floor(at))
    const x = (at / (line53.length - 1)) * gw
    const n =
      (line53[i] ?? 0) +
      ((line53[i + 1] ?? 0) - (line53[i] ?? 0)) * Math.max(0, (at - i - 0.7) / 0.3)
    svg.style.clipPath = `inset(-40px ${gw - x}px -40px -20px)`
    dot.style.transform = `translate(${x}px, ${gh - (n / 60) * gh}px)`
    if (per) per.textContent = `${Math.round(n)}%`
  })
  cue(DRAW, 'rise', { long: LONG, gain: 0.6 })
}
