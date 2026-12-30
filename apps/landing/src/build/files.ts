import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { AstroIntegration } from 'astro'
import type { Config } from '../config'

/** The address of Web3Forms. The page may talk to it only when there is a contact form. */
export const FORMS = 'https://api.web3forms.com'

const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`

/** What stands in the page itself. The security policy names each of them, so nothing else can run. */
export function inlineIn(pages: string[], tag: 'script' | 'style'): string[] {
  const parts = pages.flatMap((html) => [
    ...html.matchAll(new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g')),
  ])
  const runs = parts.filter(([, about = '']) => !/\ssrc=|ld\+json/.test(about))
  return [...new Set(runs.map(([, , text = '']) => hash(text)))]
}

/** What Cloudflare adds to every answer. As strict as for the web version (apps/app/web/static/_headers). */
export function headers(pages: string[], { formKey }: Pick<Config, 'formKey'>): string {
  const policy = [
    "default-src 'none'",
    ["script-src 'self'", ...inlineIn(pages, 'script')].join(' '),
    ["style-src 'self'", ...inlineIn(pages, 'style')].join(' '),
    "font-src 'self'",
    "img-src 'self'",
    `connect-src ${formKey ? FORMS : "'none'"}`,
    `form-action ${formKey ? FORMS : "'none'"}`,
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ')
  return `/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), geolocation=(), microphone=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

# Not for good, although their names change with what is in them: a file that is missing for a moment gets this too.
/assets/*
  Cache-Control: public, max-age=3600

# The Android app asks this one whether there is a newer version. It says nothing but that, so anyone may read it.
/download/latest.json
  Access-Control-Allow-Origin: *

# Never shown in place of downloaded, and by the right name.
/download/*.apk
  Content-Type: application/vnd.android.package-archive
  Content-Disposition: attachment
/windows/*.exe
  Content-Disposition: attachment
`
}

/** Without an address, each page itself asks not to be found. A robot has to be let in to read that. */
export const robots = ({ site }: Pick<Config, 'site'>) =>
  `User-agent: *\nAllow: /\n${site ? `\nSitemap: ${site}/sitemap.xml\n` : ''}`

export const sitemap = (site: string, paths: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${site}${path}</loc></url>`).join('\n')}
</urlset>
`

/** The files that go along with the pages, made from what was built. */
export const files = (config: Config): AstroIntegration => ({
  name: 'files',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const at = (name: string) => fileURLToPath(new URL(name, dir))
      const names = ['index.html', 'privacy.html', '404.html']
      const pages = await Promise.all(names.map((name) => readFile(at(name), 'utf8')))
      await writeFile(at('_headers'), headers(pages, config))
      await writeFile(at('robots.txt'), robots(config))
      if (config.site) await writeFile(at('sitemap.xml'), sitemap(config.site, ['/', '/privacy']))
    },
  },
})
