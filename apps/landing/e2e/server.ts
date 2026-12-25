/** Cloudflare, with the page on it: `node e2e/server.ts <folder> <port>`. The headers are the ones of `_headers`. */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
}
const [folder = 'dist', port = '4811'] = process.argv.slice(2)

function headersFor(path: string): Record<string, string> {
  const headers: Record<string, string> = {}
  let applies = false
  for (const line of readFileSync(join(folder, '_headers'), 'utf8').split('\n')) {
    if (line.startsWith('/')) applies = path.startsWith(line.replace('*', ''))
    const [, name, value] = /^ {2}([\w-]+): (.*)$/.exec(line) ?? []
    // Only for https, and this is http.
    if (applies && name && value && name !== 'Strict-Transport-Security') headers[name] = value
  }
  return headers
}

/** "/" is index.html, "/privacy" is privacy.html, and what isn't there is 404.html. */
function fileFor(path: string): { file: string; status: number } {
  const wanted = path === '/' ? '/index.html' : path
  for (const name of [wanted, `${wanted}.html`]) {
    const file = join(folder, name)
    if (existsSync(file) && statSync(file).isFile()) return { file, status: 200 }
  }
  return { file: join(folder, '404.html'), status: 404 }
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://site')
  const { file, status } = fileFor(decodeURIComponent(pathname))
  const type = TYPES[extname(file)] ?? 'text/plain; charset=utf-8'
  const isText = /text|svg|xml/.test(type)
  const body = readFileSync(file)
  response.writeHead(status, {
    'content-type': type,
    ...(isText && { 'content-encoding': 'gzip' }),
    ...headersFor(pathname),
  })
  response.end(isText ? gzipSync(body) : body)
}).listen(Number(port), '127.0.0.1')
