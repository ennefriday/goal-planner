import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AREAS } from './areas'
import { EASE, TIMES } from './components/motion'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const design = readFileSync(new URL('../../../DESIGN.md', import.meta.url), 'utf8')

const spec = Object.fromEntries(
  [...design.matchAll(/^ {2}([a-z-]+): "(#[0-9A-Fa-f]{6})"/gm)].map((m) => [
    m[1],
    m[2]?.toLowerCase(),
  ]),
)
const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`No ${selector} in tokens.css`)
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--([a-z-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
  )
}
const DARK = ':root[data-theme="dark"]'

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a = '', b = '') => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('tokens match DESIGN.md', () => {
  const names = ['bg', 'surface', 'ink', 'muted', 'line', 'primary', 'on-primary']
  it.each(names)('%s in both themes', (name) => {
    expect(spec[name]).toBeDefined()
    expect(block(':root')[name]).toBe(spec[name])
    expect(block(DARK)[name]).toBe(spec[`dark-${name}`])
  })

  it.each(AREAS)('%s area in both themes', (area) => {
    expect(spec[`area-${area}`]).toBeDefined()
    expect(block(`[data-area="${area}"]`)).toEqual({
      area: spec[`area-${area}`],
      'on-area': spec[`area-${area}-on`],
      'area-tint': spec[`area-${area}-tint`],
    })
    expect(block(`${DARK} [data-area="${area}"]`)).toEqual({
      area: spec[`area-${area}-solid-dark`],
      'area-tint': spec[`area-${area}-tint-dark`],
    })
  })
})

it('movement by script takes as long as movement by style', () => {
  for (const [name, time] of Object.entries(TIMES))
    expect(css).toContain(`--time-${name}: ${time}ms;`)
  for (const [name, curve] of Object.entries(EASE))
    expect(css).toContain(`--ease-${name}: ${curve};`)
})

describe('control outlines can be seen (3:1 or better)', () => {
  const dark = block(DARK)
  const grounds: [string, Record<string, string | undefined>][] = [
    ['light', block(':root')],
    ['dark', dark],
    ['dark sheet', { ...dark, ...block(`${DARK} [data-raised]`) }],
  ]
  it.each(grounds)('%s', (_, t) => {
    expect(contrast(t.control, t.bg)).toBeGreaterThanOrEqual(3)
    expect(contrast(t.control, t.surface)).toBeGreaterThanOrEqual(3)
    expect(contrast(t.muted, t.surface)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('text is readable (4.5:1 or better)', () => {
  it.each([':root', DARK])('page text in %s', (theme) => {
    const t = block(theme)
    for (const ground of [t.bg, t.surface]) {
      expect(contrast(t.ink, ground)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.muted, ground)).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(t['on-primary'], t.primary)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(AREAS)('%s tiles', (area) => {
    const light = block(`[data-area="${area}"]`)
    const dark = block(`${DARK} [data-area="${area}"]`)
    expect(contrast(light['on-area'], light.area)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(light['on-area'], dark.area)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(block(':root').muted, light['area-tint'])).toBeGreaterThanOrEqual(4.5)
    expect(contrast(block(DARK).muted, dark['area-tint'])).toBeGreaterThanOrEqual(4.5)
  })
})
