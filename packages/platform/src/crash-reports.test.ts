import type { Crash } from '@goalwren/domain'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Device, letterFor, readDevice, readNative, sendLetter } from './crash-reports'
import { crashService, debugId } from './crash-service'

const DSN = 'https://0123456789abcdef0123456789abcdef@o42.ingest.de.sentry.io/4507'

describe('the address', () => {
  it('is read from the DSN', () => {
    expect(crashService(DSN)).toEqual({
      origin: 'https://o42.ingest.de.sentry.io',
      url: 'https://o42.ingest.de.sentry.io/api/4507/envelope/?sentry_key=0123456789abcdef0123456789abcdef&sentry_version=7',
    })
    expect(crashService('')).toBeNull()
  })

  it.each([
    'http://key@o42.ingest.de.sentry.io/1',
    'https://o42.ingest.de.sentry.io/1',
    "https://key@host.io; script-src 'unsafe-inline'/1",
    'https://key@host.io/one',
  ])('%s stops the build', (dsn) => {
    expect(() => crashService(dsn)).toThrow()
  })
})

const device: Device = {
  kind: 'Samsung SM-A042F',
  system: { name: 'Android', version: '14' },
  browser: { name: 'WebView', version: '144' },
}
const crash: Crash = {
  source: 'page',
  version: '1.0.0',
  errors: [
    {
      type: 'TypeError',
      text: 'Something is not iterable',
      places: [
        { file: 'index-B1xY_3-z.js', line: 1, column: 5 },
        { file: 'index-B1xY_3-z.js', line: 1, column: 9 },
      ],
    },
    { type: 'UnknownError', text: '', places: [] },
  ],
}
const ID = '0123456789abcdef0123456789abcdef'

const open = (letter: string) => letter.split('\n').map((line) => JSON.parse(line))

describe('the letter to Sentry', () => {
  it('has the shape of an envelope, and nothing that isn’t meant to be in it', () => {
    const frame = {
      filename: 'app:///assets/index-B1xY_3-z.js',
      abs_path: 'app:///assets/index-B1xY_3-z.js',
      lineno: 1,
      in_app: true,
    }
    expect(open(letterFor({ id: ID, crash, device }))).toEqual([
      { event_id: ID },
      { type: 'event' },
      {
        event_id: ID,
        platform: 'javascript',
        level: 'fatal',
        release: 'goalwren@1.0.0',
        sdk: { name: 'goalwren', version: '1.0.0', settings: { infer_ip: 'never' } },
        contexts: {
          os: { name: 'Android', version: '14' },
          browser: { name: 'WebView', version: '144' },
          device: { model: 'Samsung SM-A042F' },
        },
        exception: {
          // Sentry wants the cause first, and in each stack the last call at the end.
          values: [
            { type: 'UnknownError', value: '' },
            {
              type: 'TypeError',
              value: 'Something is not iterable',
              mechanism: { type: 'generic', handled: false },
              stacktrace: {
                frames: [
                  { ...frame, colno: 9 },
                  { ...frame, colno: 5 },
                ],
              },
            },
          ],
        },
        debug_meta: {
          images: [
            {
              type: 'sourcemap',
              code_file: 'app:///assets/index-B1xY_3-z.js',
              debug_id: debugId('index-B1xY_3-z.js'),
            },
          ],
        },
      },
    ])
  })

  it('names a method of the Android part', () => {
    const [error] = readNative('android', {
      type: 'java.lang.IllegalStateException',
      places: [{ name: 'app.goalwren.mobile.push.PushStore.user', file: 'PushStore.kt', line: 7 }],
    }) ?? [undefined]
    if (!error) throw new Error('Nothing was read')
    const letter = letterFor({
      id: ID,
      crash: { source: 'android', version: '1.0.0', errors: [error] },
      device,
    })
    const [, , event] = open(letter)
    expect(event.platform).toBe('java')
    expect(event.debug_meta).toBeUndefined()
    expect(event.exception.values[0]).toMatchObject({
      type: 'java.lang.IllegalStateException',
      stacktrace: {
        frames: [
          {
            module: 'app.goalwren.mobile.push.PushStore',
            function: 'user',
            filename: 'PushStore.kt',
            lineno: 7,
            in_app: true,
          },
        ],
      },
    })
  })
})

describe('what the native part tells', () => {
  it('is held against the shape it must have', () => {
    const secret = 'Mama, divorce'
    expect(
      readNative('android', {
        type: `java.lang.Error: ${secret}`,
        text: secret,
        message: secret,
        places: [
          { name: secret, file: 'A.kt', line: 1 },
          { name: 'a.B.c', file: secret, line: 1 },
          { name: 'a.B.c', file: 'A.kt', line: secret },
          { name: 'a.B.<init>', file: 'A.kt', line: 3, more: secret },
        ],
      }),
    ).toEqual([
      { type: 'Error', text: '', places: [{ name: 'a.B.<init>', file: 'A.kt', line: 3 }] },
    ])
    for (const odd of [null, undefined, 'x', 7, [secret]]) {
      expect(readNative('android', odd)).toBeNull()
    }
  })

  it('a release of the Android app names its build in place of the file', () => {
    const file = `r8-map-id-${'0f'.repeat(32)}`
    expect(
      readNative('android', { type: 'ANR', places: [{ name: 'a.B.c', file, line: 3 }] }),
    ).toEqual([{ type: 'ANR', text: '', places: [{ name: 'a.B.c', file, line: 3 }] }])
  })

  it('a panic on Windows is a place in the code', () => {
    expect(
      readNative('windows', {
        type: 'panic',
        places: [{ file: 'src/updates.rs', line: 4, column: 9 }],
      }),
    ).toEqual([
      { type: 'panic', text: '', places: [{ file: 'src/updates.rs', line: 4, column: 9 }] },
    ])
  })
})

const CHROME =
  'Mozilla/5.0 (Linux; Android 14; SM-A042F Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/144.0.1.2 Mobile Safari/537.36'
const EDGE =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 Edg/144.0.0.0'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'

describe('the kind of device', () => {
  const say = ({ kind, system, browser }: Device) =>
    [kind, `${system.name} ${system.version}`.trim(), `${browser.name} ${browser.version}`].join(
      ', ',
    )
  it.each([
    [
      'the Android app',
      {
        app: 'android',
        userAgent: CHROME,
        touch: true,
        phone: { maker: 'samsung', model: 'SM-A042F', release: '14' },
      },
      'Samsung SM-A042F, Android 14, WebView 144',
    ],
    [
      'a phone that names its maker twice',
      {
        app: 'android',
        userAgent: CHROME,
        touch: true,
        phone: { maker: 'Google', model: 'Google Pixel 9', release: '16' },
      },
      'Google Pixel 9, Android 16, WebView 144',
    ],
    [
      'Windows 11',
      { app: 'windows', userAgent: EDGE, touch: false, windows: '15.0.0' },
      'Windows computer, Windows 11, WebView 144',
    ],
    [
      'Windows 10',
      { app: 'windows', userAgent: EDGE, touch: false, windows: '10.0.0' },
      'Windows computer, Windows 10, WebView 144',
    ],
    ['an iPhone', { app: 'web', userAgent: IPHONE, touch: true }, 'iPhone, iOS 18.5, Safari 18'],
    [
      'an iPad, which says it is a Mac',
      { app: 'web', userAgent: MAC, touch: true },
      'iPad, iPadOS, Safari 18',
    ],
    ['a Mac', { app: 'web', userAgent: MAC, touch: false }, 'Mac, macOS, Safari 18'],
    [
      'a browser on Windows',
      { app: 'web', userAgent: EDGE, touch: false },
      'Windows computer, Windows, Edge 144',
    ],
    [
      'a browser on Android',
      { app: 'web', userAgent: CHROME, touch: true },
      'Android phone, Android 14, Chrome 144',
    ],
    [
      'anything else',
      { app: 'web', userAgent: 'curl/8 Mama', touch: false },
      'Computer, Unknown, Unknown ',
    ],
  ] as const)('%s', (_, facts, words) => {
    expect(say(readDevice(facts))).toBe(words)
  })

  it('a phone can’t say more than its kind', () => {
    const { kind } = readDevice({
      app: 'android',
      userAgent: CHROME,
      touch: true,
      phone: { maker: 'x', model: `Mama’s phone <b>\n${'9'.repeat(80)}`, release: '14' },
    })
    expect(kind).toMatch(/^[\w ()+.-]{1,60}$/)
  })
})

describe('sending', () => {
  afterEach(() => vi.unstubAllGlobals())
  const answer = (status: number) => {
    const fetch = vi.fn(
      async (_url: string, _options: RequestInit) => new Response('{}', { status }),
    )
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it.each([
    [200, 'sent'],
    [429, 'later'],
    [503, 'later'],
    [400, 'refused'],
    [403, 'refused'],
    [413, 'refused'],
  ] as const)('an answer of %i means %s', async (status, outcome) => {
    answer(status)
    expect(await sendLetter('letter', DSN)).toBe(outcome)
  })

  it('without a connection it is tried again later', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await sendLetter('letter', DSN)).toBe('later')
  })

  it('says nothing about where it comes from', async () => {
    const fetch = answer(200)
    await sendLetter('letter', DSN)
    const [url, options] = fetch.mock.calls[0] ?? []
    expect(url).toBe(crashService(DSN)?.url)
    expect(options).toMatchObject({
      method: 'POST',
      body: 'letter',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    })
    // Any header of our own would make the browser ask first, and is one more thing that is sent.
    expect(options?.headers).toBeUndefined()
  })
})

it('no two files have the same number', () => {
  const ids = Array.from({ length: 5000 }, (_, n) =>
    debugId(`page-${n.toString(36).padStart(8, '0')}.js`),
  )
  expect(new Set(ids).size).toBe(5000)
  for (const id of ids.slice(0, 50)) {
    expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-8[\da-f]{3}-[\da-f]{12}$/)
  }
})
