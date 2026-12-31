import type { Film } from '../kit'
import { opening } from '../launch/1-opening'
import { name } from '../launch/2-name'
import { goal } from '../launch/3-goal'
import { today } from '../launch/4-today'
import { more } from '../launch/5-more'
import { devices } from '../launch/6-devices'
import { steps } from '../launch/7-steps'
import { end } from '../launch/8-end'

export const duration = 56.6

export async function build(film: Film) {
  await opening(film)
  name(film)
  goal(film)
  today(film)
  more(film)
  devices(film)
  steps(film)
  await end(film, duration)
}
