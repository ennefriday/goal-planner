/**
 * The one file for crash reports: what the native parts know about a crash, what kind of device this is, and the way to
 * Sentry. Sentry's own library isn't used. It is about 30 times as large, and collects a lot by itself that would have to
 * be switched off again. What is sent is written here, in the shape that Sentry documents for its "envelopes":
 * https://develop.sentry.dev/sdk/foundations/envelopes/
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Crash, Fault, Place } from '@goalwren/domain'
import { invoke } from '@tauri-apps/api/core'
import { CRASH_REPORTS } from './config'
import { crashService, debugId } from './crash-service'
import { platform } from './device'

/** While there is no address, there is no question, no setting and nothing is noted. Nor while developing. */
export const reportsCrashes = CRASH_REPORTS !== '' && !import.meta.env.DEV

/* ---- The device ---- */

type Named = { name: string; version: string }

export interface Device {
  /** "Samsung SM-A042F", "iPhone" or "Windows computer". */
  kind: string
  system: Named
  browser: Named
}

type Phone = { maker: string; model: string; release: string }

interface Facts {
  app: 'android' | 'windows' | 'web'
  userAgent: string
  touch: boolean
  phone?: Phone
  /** What Windows calls its version. From 13 on, that is Windows 11. */
  windows?: string
}

const short = (text: string) =>
  text
    .replace(/[^\w ()+.-]/g, '')
    .trim()
    .slice(0, 40)

const BROWSERS: [RegExp, string][] = [
  [/Edg(?:A|iOS)?\/(\d+)/, 'Edge'],
  [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'],
  [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'],
  [/Version\/(\d+).*Safari\//, 'Safari'],
]

function browserIn({ app, userAgent }: Facts): Named {
  for (const [pattern, name] of BROWSERS) {
    const [, version] = pattern.exec(userAgent) ?? []
    if (version) return { name: app === 'web' ? name : 'WebView', version }
  }
  return { name: 'Unknown', version: '' }
}

function machineIn({ userAgent, touch, phone, windows }: Facts): Pick<Device, 'kind' | 'system'> {
  if (phone) {
    const [maker, model] = [short(phone.maker), short(phone.model)]
    const isNamed = model.toLowerCase().startsWith(maker.toLowerCase())
    const kind = isNamed ? model : `${maker.charAt(0).toUpperCase()}${maker.slice(1)} ${model}`
    return { kind: kind.slice(0, 60), system: { name: 'Android', version: short(phone.release) } }
  }
  const [, android] = /Android (\d+)/.exec(userAgent) ?? []
  if (android) return { kind: 'Android phone', system: { name: 'Android', version: android } }
  const [, name, major, minor] = /(iPhone|iPad).*? OS (\d+)_(\d+)/.exec(userAgent) ?? []
  if (name) return { kind: name, system: { name: 'iOS', version: `${major}.${minor}` } }
  if (/Macintosh/.test(userAgent)) {
    return touch
      ? { kind: 'iPad', system: { name: 'iPadOS', version: '' } }
      : { kind: 'Mac', system: { name: 'macOS', version: '' } }
  }
  if (/Windows/.test(userAgent)) {
    const major = Number.parseInt(windows ?? '', 10)
    const version = major >= 13 ? '11' : major > 0 ? '10' : ''
    return { kind: 'Windows computer', system: { name: 'Windows', version } }
  }
  return { kind: 'Computer', system: { name: 'Unknown', version: '' } }
}

export const readDevice = (facts: Facts): Device => ({
  ...machineIn(facts),
  browser: browserIn(facts),
})

interface MoreAboutBrowser {
  getHighEntropyValues(names: string[]): Promise<{ platformVersion?: string }>
}

async function windowsVersion(): Promise<string | undefined> {
  const { userAgentData } = navigator as { userAgentData?: MoreAboutBrowser }
  const more = await userAgentData?.getHighEntropyValues(['platformVersion']).catch(() => null)
  return more?.platformVersion
}

/** The kind of device: never its name, a serial number or anything else that is only about this one. */
export async function thisDevice(): Promise<Device> {
  const { userAgent, maxTouchPoints } = navigator
  const app = platform()
  return readDevice({
    ...{ app, userAgent, touch: maxTouchPoints > 1 },
    phone: onAndroid() ? await Crashes.phone() : undefined,
    windows: /Windows/.test(userAgent) ? await windowsVersion() : undefined,
  })
}

/* ---- What the native part saw ---- */

interface CrashesPlugin {
  phone(): Promise<Phone>
  /** How the app ended since the last time this was asked. From then on it takes notes. */
  take(): Promise<{ crashes: unknown[] }>
  /** Takes no more notes, and removes what it has. */
  forget(): Promise<void>
}

const Crashes = registerPlugin<CrashesPlugin>('Crashes')

const onAndroid = () =>
  Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('Crashes')

/** In a release, Android's part names the build in place of the file. */
const FILE = /^([\w./-]{1,120}\.(java|kt|rs)|r8-map-id-[\da-f]{64})$/
const METHOD = /^[\w$]+(\.[\w$<>-]+){1,20}$/
const TYPE = /^[\w$]+(\.[\w$]+){0,20}$/

/** The build machine's folders say nothing. A library's file is known by its last parts. */
const lastParts = (path: string) => path.split(/[\\/]/).slice(-4).join('/')

function readPlace(place: { [key in keyof Place]?: unknown } | null): Place[] {
  const file = lastParts(String(place?.file))
  const [line, column, name] = [place?.line, place?.column, place?.name]
  if (!FILE.test(file) || !Number.isInteger(line) || Number(line) < 1) return []
  if (name !== undefined && !(typeof name === 'string' && METHOD.test(name))) return []
  return [
    {
      ...{ file, line: Number(line) },
      ...(Number.isInteger(column) && { column: Number(column) }),
      ...(name !== undefined && { name }),
    },
  ]
}

/** Our native parts leave out every text already. Whatever else is in there goes no further than this. */
export function readNative(source: 'android' | 'windows', saw: unknown): Fault[] | null {
  if (typeof saw !== 'object' || saw === null || Array.isArray(saw)) return null
  const { type, places } = saw as { type?: unknown; places?: unknown }
  return [
    {
      type:
        typeof type === 'string' && TYPE.test(type)
          ? type
          : source === 'android'
            ? 'Error'
            : 'panic',
      text: '',
      places: Array.isArray(places) ? places.flatMap(readPlace).slice(0, 20) : [],
    },
  ]
}

/** What ended the app itself since the last start: on Android and Windows. The page can't see that. */
export async function takeNativeCrashes(): Promise<Pick<Crash, 'source' | 'errors'>[]> {
  const source = platform()
  if (source === 'web') return []
  const saw = onAndroid()
    ? (await Crashes.take()).crashes
    : source === 'windows'
      ? [await invoke<unknown>('crash_take')]
      : []
  return saw.flatMap((one) => {
    const errors = readNative(source, one)
    return errors ? [{ source, errors }] : []
  })
}

/** Android's own part takes no notes from now on. The one on Windows only ever keeps a line number. */
export async function forgetNativeCrashes(): Promise<void> {
  if (onAndroid()) await Crashes.forget()
}

/* ---- The letter ---- */

const LANGUAGE = { page: 'javascript', android: 'java', windows: 'other' } as const

function frame(source: Crash['source'], { file, line, column, name }: Place) {
  if (source === 'page') {
    const path = `app:///assets/${file}`
    return { filename: path, abs_path: path, lineno: line, colno: column, in_app: true }
  }
  const dot = name?.lastIndexOf('.') ?? -1
  return {
    ...(name && { module: name.slice(0, dot), function: name.slice(dot + 1) }),
    ...{ filename: file, lineno: line, colno: column },
    in_app: name ? name.startsWith('app.goalwren.') : file.startsWith('src/'),
  }
}

export interface Report {
  id: string
  crash: Crash
  device: Device
}

/** The report, word for word as it is sent. What isn't in here isn't sent. */
export function letterFor({ id, crash, device }: Report): string {
  const { source, version, errors } = crash
  const files = new Set(
    source === 'page' ? errors.flatMap(({ places }) => places.map(({ file }) => file)) : [],
  )
  const event = {
    event_id: id,
    platform: LANGUAGE[source],
    level: 'fatal',
    release: `goalwren@${version}`,
    // The last one tells Sentry not to keep the internet address that the report comes from.
    sdk: { name: 'goalwren', version, settings: { infer_ip: 'never' } },
    contexts: { os: device.system, browser: device.browser, device: { model: device.kind } },
    exception: {
      values: errors
        .map(({ type, text, places }, index) => ({
          type,
          value: text,
          ...(index === 0 && { mechanism: { type: 'generic', handled: false } }),
          ...(places.length > 0 && {
            stacktrace: { frames: places.map((place) => frame(source, place)).reverse() },
          }),
        }))
        .reverse(),
    },
    ...(files.size > 0 && {
      debug_meta: {
        images: [...files].map((file) => ({
          type: 'sourcemap',
          code_file: `app:///assets/${file}`,
          debug_id: debugId(file),
        })),
      },
    }),
  }
  return [{ event_id: id }, { type: 'event' }, event].map((part) => JSON.stringify(part)).join('\n')
}

/**
 * `later` when nobody answered, or the service has too much to do. `refused` when it will never take this one. A text
 * without any header of our own is let through without the browser asking the service first.
 */
export async function sendLetter(
  letter: string,
  to: string = CRASH_REPORTS,
): Promise<'sent' | 'later' | 'refused'> {
  const service = crashService(to)
  if (!service) return 'refused'
  try {
    const { ok, status } = await fetch(service.url, {
      method: 'POST',
      body: letter,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(20_000),
    })
    return ok ? 'sent' : status === 429 || status >= 500 ? 'later' : 'refused'
  } catch {
    return 'later'
  }
}
