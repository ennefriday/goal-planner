import type { Plugin } from 'vite'

const NIGHT = ':root[data-theme="dark"]'

/**
 * The colours of the app (packages/ui/src/tokens.css), made to work here. Its Tailwind block becomes plain variables, and
 * everything for the dark theme is there twice more: for `data-preview="dark"`, a part that is always dark, and for a
 * device in the dark on which no script has run.
 */
export function plainTokens(css: string): string {
  const plain = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace('@theme inline', ':root')
    .replace(/^ *--[\w-]*\*:.*$/gm, '')
  const night = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s?.includes(NIGHT))
  const again = (scope: string) =>
    night
      .map(([, selector = '', body]) => {
        const last = selector.split(',').at(-1)?.trim().replace(NIGHT, scope)
        return `${last}{${body}}`
      })
      .join('\n')
  return `${plain}
${again('[data-preview="dark"]')}
@media (prefers-color-scheme: dark) {
${again(':root:not([data-theme])')}
}`
}

export const tokens = (): Plugin => ({
  name: 'tokens',
  enforce: 'pre',
  transform(code, id) {
    return id.split('?')[0]?.endsWith('/ui/src/tokens.css') ? plainTokens(code) : undefined
  },
})
