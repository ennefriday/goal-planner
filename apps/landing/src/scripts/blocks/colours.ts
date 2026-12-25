import type { Hue } from '../../lib/year'
import { mix3, type Vec3 } from './maths'

const HUES: Hue[] = [
  'health',
  'education',
  'career',
  'financial',
  'relationships',
  'spiritual',
  'mental',
  'personal',
]

export interface Colours {
  /** Of each area: done, and not done yet. */
  areas: Record<Hue, [solid: Vec3, pale: Vec3]>
  /** A day of the week that isn't today. */
  plain: Vec3
}

/** "#f4614e" or "#fff" as three numbers from 0 to 1. The build writes the short form where it can. */
export const rgb = (text: string): Vec3 => {
  const hex = text.length === 4 ? text.replace(/\w/g, '$&$&') : text
  const part = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16) / 255
  return [part(1), part(3), part(5)]
}
const times = (colour: Vec3, by: number): Vec3 => [colour[0] * by, colour[1] * by, colour[2] * by]

/**
 * The app's own colours, for things that stand in the light. A solid block is darker than a flat tile, so the two deepest
 * are lifted a little, and what is pale is a bit stronger than the app's tint, or it would be white in the sun.
 */
export function coloursFrom(token: (name: string, area?: Hue) => string, night: boolean): Colours {
  const page = rgb(token('--bg'))
  const areas = HUES.map((hue): [Hue, [Vec3, Vec3]] => {
    const area = rgb(token('--area', hue))
    const lift = hue === 'personal' ? 1.16 : hue === 'spiritual' && !night ? 1.2 : 1
    const isDeep = rgb(token('--on-area', hue))[0] === 1
    const pale = night
      ? mix3(rgb(token('--area-tint', hue)), area, isDeep ? 0.16 : 0)
      : mix3(page, area, 0.21)
    return [hue, [times(area, lift), pale]]
  })
  return {
    areas: Object.fromEntries(areas) as Colours['areas'],
    plain: times(rgb(token('--line')), night ? 1.26 : 0.965),
  }
}

/** The colours that the page has right now. */
export function readColours(night: boolean): Colours {
  const probe = document.createElement('i')
  probe.hidden = true
  document.body.append(probe)
  const styles = getComputedStyle(probe)
  const colours = coloursFrom((name, area) => {
    if (area) probe.dataset.area = area
    else delete probe.dataset.area
    return styles.getPropertyValue(name).trim()
  }, night)
  probe.remove()
  return colours
}
