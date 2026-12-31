import { el, type Film, leave, phone, rise, scene, tap, words } from '../kit'
import { cut, shot } from '../photo'
import { on, starts } from './voice'

/** Where the phone stands, here and on Today. */
export const standing = ({ pick }: Film) => ({
  ...{ x: pick(1130, 170), y: pick(96, 470), w: pick(590, 740) },
})
export const saying = ({ pick, W }: Film) => ({
  ...{ x: pick(120, 0), y: pick(330, 150), w: pick(930, W), align: pick('left', 'center') },
  ...{ lineHeight: '1.0', fontWeight: '800', letterSpacing: '-0.05em' },
})

/** A goal, its steps, and a habit, on the real pages. */
export function goal(film: Film) {
  const { tl, pick, cue } = film
  const START = on('Set') - 0.16
  const END = on('Then')
  const box = scene(film, START, END)
  const big = pick(150, 124)
  const look = saying(film)

  const set = words(box, 'Set a goal.', big, look)
  rise(film, set.all, starts(47, 3))
  const into = words(box, pick('Break it|into steps,', 'Break it|into steps,'), big, look)
  leave(film, set.all, on('Break') - 0.32)
  rise(film, into.all, starts(50, 4))
  const just = words(box, pick('or just add|a habit.', 'or just add|a habit.'), big, look)
  leave(film, into.all, on('or') - 0.3)
  rise(film, just.all, starts(54, 5))
  leave(film, just.all, END - 0.3)

  const { box: body, glass, scale } = phone(box, standing(film))
  tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, START)
  const page = el(glass, '', { inset: '0' })
  shot(page, 'goal-page-long', { w: 390 * scale })
  // Down to the steps, which come out of the page.
  const DOWN = on('Break') - 0.16
  tl.to(page, { y: -640 * scale, duration: 0.8, ease: 'glide' }, DOWN)
  cue(DOWN, 'sweep', { long: 0.6, gain: 0.4 })
  const steps = [
    { part: [16, 743, 358, 97], y: 743, r: 22 },
    { part: [8, 846, 366, 50], y: 846, r: 14 },
    { part: [40, 901, 334, 60], y: 901, r: 14 },
    { part: [8, 1022, 366, 46], y: 1022, r: 14 },
  ] as const
  for (const [i, { part, r }] of steps.entries()) {
    const [x, y, w, h] = part
    const piece = cut(body, 'goal-page-long', [x, y, w, h], {
      ...{
        x: x * scale + body.offsetWidth * 0.028,
        y: (y - 640) * scale + body.offsetWidth * 0.028,
      },
      ...{ scale, r },
    })
    const t = on('steps') - 0.12 + i * 0.1
    piece.style.boxShadow = '0 24px 60px rgb(23 22 31 / 0.2)'
    tl.fromTo(piece, { opacity: 0 }, { opacity: 1, duration: 0.06, ease: 'none' }, t)
    tl.fromTo(
      piece,
      { scale: 1 },
      { scale: pick(1.18, 1.14), duration: 0.5, ease: 'pop', transformOrigin: '50% 50%' },
      t,
    )
    tl.to(piece, { scale: 1, duration: 0.3, ease: 'power2.inOut' }, on('or') - 0.1 + i * 0.03)
    tl.to(piece, { opacity: 0, duration: 0.05, ease: 'none' }, on('or') + 0.24 + i * 0.03)
    cue(t, 'tick', { note: 64 + i * 3, gain: 0.7, pan: 0.3 })
  }

  // Only a habit: the form asks for a name and nothing else.
  const ADD = on('just') - 0.06
  const habits = el(glass, '', { inset: '0' })
  shot(habits, 'habits-long', { w: 390 * scale })
  tl.fromTo(habits, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'none' }, ADD - 0.1)
  const dim = el(glass, '', { inset: '0', background: 'rgb(23 22 31 / 0.5)' })
  tl.fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'none' }, ADD + 0.06)
  const sheet = cut(glass, 'habit-new-empty', [0, 297, 390, 547], { scale, r: 0 })
  sheet.style.borderRadius = `${28 * scale}px ${28 * scale}px 0 0`
  tl.fromTo(sheet, { yPercent: 105 }, { yPercent: 0, duration: 0.42 }, ADD + 0.06)
  cue(ADD + 0.1, 'sweep', { long: 0.35, gain: 0.5 })
  if (film.tall) tap(film, glass, 195 * scale, 794 * scale, on('habit') + 0.2, 56 * scale)
}
