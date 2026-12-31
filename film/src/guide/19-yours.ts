import type { Film } from '../kit'
import { chapter } from './kit'

export const duration = 6
export const build = (film: Film) => void chapter(film, 19, duration)
