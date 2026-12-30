import { expect, test } from 'vitest'
import { headers, inlineIn, robots, sitemap } from './files'

const page =
  '<style>a{}</style><style data-x>b{}</style><script>c()</script><script type="module" src="/d.js"></script><script type="application/ld+json">{}</script>'

test('the policy names what stands in the pages, once, and nothing else', () => {
  expect(inlineIn([page, page], 'style')).toHaveLength(2)
  // From `printf 'c()' | openssl dgst -sha256 -binary | base64`
  expect(inlineIn([page, page], 'script')).toEqual([
    "'sha256-uv6BXxguRKhBqgeOtcyTvppA2Vttceh37dUo7xwS8Ug='",
  ])
})

test('only a page with a contact form may talk to another server', () => {
  expect(headers([page], { formKey: null })).not.toContain('https:')
  const open = headers([page], { formKey: 'key' })
  expect(open).toContain('connect-src https://api.web3forms.com;')
  expect(open).toContain('form-action https://api.web3forms.com;')
  expect(open).not.toContain('unsafe')
})

test('a file that is missing for a moment is asked for again within the hour', () => {
  // The rule for /assets/ also holds for what isn't there, and that can't be told apart.
  expect(headers([page], { formKey: null })).toMatch(
    /\n\/assets\/\*\n {2}Cache-Control: public, max-age=3600\n/,
  )
})

test('search engines hear of the pages once there is an address', () => {
  expect(robots({ site: null })).toBe('User-agent: *\nAllow: /\n')
  expect(robots({ site: 'https://a.example' })).toContain('Sitemap: https://a.example/sitemap.xml')
  expect(sitemap('https://a.example', ['/', '/privacy'])).toContain(
    '<loc>https://a.example/privacy</loc>',
  )
})

test('the Android app may read which version is out, and nothing else is opened to other pages', () => {
  const all = headers([page], { formKey: null })
  expect(all.match(/Access-Control-Allow-Origin/g)).toHaveLength(1)
  expect(all).toContain('/download/latest.json\n  Access-Control-Allow-Origin: *\n')
})
