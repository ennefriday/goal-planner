import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { plainTokens } from './tokens'

const css = plainTokens(
  readFileSync(new URL('../../../../packages/ui/src/tokens.css', import.meta.url), 'utf8'),
)
/** The values that a selector sets, in the order of the file. */
const of = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, s = '']) => s.split(',').some((one) => one.trim() === selector))
    .map(([, , body]) => body)
    .join()

test('nothing of Tailwind is left', () => {
  expect(css).not.toContain('@theme')
  expect(css).not.toContain('*:')
  expect(of(':root')).toContain('--ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)')
})

test('a part that is always dark, and a dark device without a script, get the dark colours', () => {
  for (const area of ['health', 'career', 'spiritual', 'personal']) {
    const night = of(`:root[data-theme="dark"] [data-area="${area}"]`)
    expect(night).toContain('--area:')
    expect(of(`[data-preview="dark"] [data-area="${area}"]`)).toBe(night)
    expect(of(`:root:not([data-theme]) [data-area="${area}"]`)).toBe(night)
  }
  expect(of(':root:not([data-theme])')).toContain('--bg: #121118')
  expect(css.indexOf(':root:not([data-theme])')).toBeGreaterThan(css.indexOf('@media'))
})
