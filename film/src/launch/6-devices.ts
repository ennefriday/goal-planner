import { clamp, el, type Film, icon, leave, NOTE, phone, rise, scene, tap, words } from '../kit'
import { cut, place, shot } from '../photo'
import { on, starts } from './voice'

/** Ticked on the phone, ticked on the computer. Then the connection goes, and it still works. */
export function devices(film: Film) {
  const { tl, W, H, pick, cue } = film
  const START = on('On') - 0.24
  const END = on('Ready') - 0.2
  const box = scene(film, START, END + 0.4, { background: 'var(--bg)' })
  const big = pick(124, 118)
  const look = {
    ...{ y: pick(70, 170), w: W, align: 'center', lineHeight: '1.02' },
    ...{ fontWeight: '800', letterSpacing: '-0.05em' },
  }
  const both = words(
    box,
    pick('On your phone and your computer.', 'On your phone|and your computer.'),
    big,
    look,
  )
  rise(film, both.all, starts(89, 6))
  const still = words(box, 'Even offline.', pick(150, 150), look)
  leave(film, both.all, on('Even') - 0.32)
  rise(film, still.all, starts(95, 2))

  // The computer, behind.
  const dw = pick(1330, 960)
  const ds = dw / 1240
  const bar = 40
  const desk = el(box, 'window', {
    ...{ x: pick(90, 60), y: pick(268, 540), w: dw, h: 780 * ds + bar, r: 26 },
  })
  el(desk, '', { w: dw, h: bar, background: '#e4e3ea' })
  for (let i = 0; i < 3; i++)
    el(desk, '', { x: dw - 44 - i * 34, y: 13, w: 14, h: 14, r: 7, background: '#a9a7b5' })
  const screen = el(desk, '', { y: bar, w: dw, h: 780 * ds, overflow: 'hidden' })
  shot(screen, 'desk-today-2', { w: dw })

  const {
    box: body,
    glass,
    scale,
  } = phone(box, {
    ...{ x: pick(1436, 260), y: pick(300, 900), w: pick(410, 560) },
  })
  tl.fromTo(body, { y: 420, rotate: 6 }, { y: 0, rotate: 0, duration: 0.8 }, START + 0.05)
  cue(START, 'whoosh', { long: 0.7, gain: 0.7 })
  shot(glass, 'today-2', { w: 390 * scale })

  // The red picture was this tile all the time.
  const [lx, ly, lw, lh] = place('desk-today', 'tile:Drink water')
  const lid = el(box, '', { inset: '0', background: '#f4614e' })
  const [left, top] = [pick(90, 60) + lx * ds, pick(268, 540) + bar + ly * ds]
  tl.fromTo(
    lid,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
    {
      clipPath: `inset(${top}px ${W - left - lw * ds}px ${H - top - lh * ds}px ${left}px round ${22 * ds}px)`,
      ...{ duration: 0.55, ease: 'glide' },
    },
    START,
  )
  tl.to(lid, { opacity: 0, duration: 0.12, ease: 'none' }, START + 0.54)

  /** The tile and the count change on one of the two. */
  const change = (
    parent: Element,
    after: string,
    key: string,
    by: number,
    head: number,
    at: number,
  ) => {
    const top = cut(parent, after, [0, 0, head, head > 400 ? 150 : 112], { scale: by, r: 0 })
    tl.fromTo(top, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, at + 0.03)
    const done = cut(parent, after, key, { scale: by })
    tl.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, at)
    tl.fromTo(done, { scale: 0.93 }, { scale: 1, duration: 0.45, ease: 'pop' }, at)
  }
  const TAP = on('phone') + 0.08
  const READ = 'tile:Read 20 minutes'
  const [x, y, w, h] = place('today-3', READ)
  tap(film, glass, (x + w * 0.6) * scale, (y + h / 2) * scale, TAP, 56 * scale)
  change(glass, 'today-3', READ, scale, 390, TAP)
  cue(TAP + 0.02, 'pop', { note: NOTE.education, pan: 0.6 })
  const THERE = on('computer') + 0.1
  change(screen, 'desk-today', READ, ds, 1240, THERE)
  cue(THERE, 'pop', { note: NOTE.education + 12, pan: -0.4 })

  // The change flies over as a small tile.
  const from = [
    pick(1436, 260) + (x + w / 2) * scale,
    pick(300, 900) + (y + h / 2) * scale,
  ] as const
  const [dx, dy, dW, dH] = place('desk-today', READ)
  const to = [pick(90, 60) + (dx + dW / 2) * ds, pick(268, 540) + bar + (dy + dH / 2) * ds] as const
  const seed = el(box, '', { x: -28, y: -28, w: 56, h: 56, r: 15, background: '#ffc93a' })
  seed.style.boxShadow = '0 10px 30px rgb(41 32 9 / 0.35)'
  film.onFrame.push((time) => {
    const t = clamp((time - TAP - 0.12) / (THERE - TAP - 0.12))
    const s = t * t * (3 - 2 * t)
    const up = Math.sin(t * Math.PI) * pick(150, 210)
    seed.style.opacity = t > 0 && t < 1 ? '1' : '0'
    seed.style.transform = `translate(${from[0] + (to[0] - from[0]) * s}px, ${from[1] + (to[1] - from[1]) * s - up}px) rotate(${t * 200}deg)`
  })

  // Without a connection.
  const OFF = on('Even') + 0.1
  const grey = el(desk, '', { inset: '0', background: 'var(--bg)' })
  tl.fromTo(grey, { opacity: 0 }, { opacity: 0.72, duration: 0.3, ease: 'none' }, OFF)
  const offline = el(glass, '', { inset: '0' })
  shot(offline, 'today-offline', { w: 390 * scale })
  tl.fromTo(offline, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, OFF)
  const sign = el(box, '', {
    x: pick(700, 430),
    y: pick(560, 640),
    w: 220,
    h: 220,
    r: 56,
    background: '#17161f',
    color: '#fff',
  })
  icon(sign, 'wifi-off', 116, { x: 52, y: 52 })
  tl.fromTo(
    sign,
    { scale: 0, rotate: -14 },
    { scale: 1, rotate: 0, duration: 0.45, ease: 'pop' },
    OFF,
  )
  cue(OFF, 'tick', { note: 50, gain: 1 })
  const PRAY = 'tile:Pray'
  const [px, py, pw, ph] = place('today-offline', PRAY)
  const TICK = on('offline') + 0.16
  tap(film, glass, (px + pw * 0.6) * scale, (py + ph / 2) * scale, TICK, 56 * scale)
  const layer = el(glass, '', { inset: '0' })
  change(layer, 'today-offline-ticked', PRAY, scale, 390, TICK)
  cue(TICK + 0.02, 'pop', { note: NOTE.spiritual + 12, pan: 0.5 })
  tl.to(
    [body, sign, desk],
    { y: H, rotate: 5, duration: 0.42, ease: 'power2.in', stagger: 0.04 },
    END - 0.3,
  )
  leave(film, still.all, END - 0.24)
  cue(END - 0.3, 'whoosh', { long: 0.6, gain: 0.6 })
}
