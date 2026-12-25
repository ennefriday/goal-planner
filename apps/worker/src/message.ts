/** What goes to a device. The app on the phone reads it: README.md describes it, and the two must stay the same. */
import type { Item, Job, Slot } from './database'

const VERSION = '1'
/** A push that can't be delivered within this many seconds after its moment is dropped. */
const LIFETIME = 4 * 3600
/** Firebase allows 4,096 bytes, names of the fields included. */
const MOST_BYTES = 4000
const MOST_TITLE = 400
/**
 * A browser gets it as JSON and encrypted, which takes room, and Apple allows 4,096 bytes for all of that. So it gets less
 * of a long text than fits on its screen, and enough slots to know what to open.
 */
const WEB = { title: 200, body: 500, slots: 15 }

/** Firebase is moving from registration tokens to installation ids, and wants to be told which one it gets. */
type Target = { token: string } | { fid: string }

export type Message = Target & { data: Record<string, string> } & (
    | { android: { priority: 'HIGH' | 'NORMAL'; ttl: string } }
    | { webpush: { headers: { Urgency: 'high'; TTL: string } } }
  )

type Device = Pick<Job, 'user' | 'token' | 'platform'>

const targetOf = ({ token }: Device): Target =>
  /^[\w-]{22}$/.test(token) ? { fid: token } : { token }

export function showMessage(device: Device, item: Item): Message {
  const { id, at, title, body, category, buttons, slots } = item
  const isWeb = device.platform === 'web'
  const data = {
    v: VERSION,
    kind: 'show',
    user: device.user,
    id: String(id),
    at,
    title: cut(title, isWeb ? WEB.title : MOST_TITLE),
    category,
    ...(buttons && { buttons }),
    slots: JSON.stringify(isWeb ? slots.slice(0, WEB.slots) : slots),
    body: '',
  }
  data.body = cut(body, isWeb ? WEB.body : MOST_BYTES - sizeOf(data))
  const left = Math.floor((Date.parse(at) - Date.now()) / 1000) + LIFETIME
  const ttl = Math.min(Math.max(left, 1), LIFETIME)
  const how = isWeb
    ? { webpush: { headers: { Urgency: 'high' as const, TTL: `${ttl}` } } }
    : { android: { priority: 'HIGH' as const, ttl: `${ttl}s` } }
  return { ...targetOf(device), data, ...how }
}

/**
 * For Android only: a browser has to show something for every push. This shows nothing, so it must not ask for hurry.
 * Google would then take the hurry from the ones that do show something.
 */
export function clearMessage(device: Device, slots: Slot[]): Message {
  const data = { v: VERSION, kind: 'clear', user: device.user, slots: JSON.stringify(slots) }
  return { ...targetOf(device), data, android: { priority: 'NORMAL', ttl: `${LIFETIME}s` } }
}

const encoder = new TextEncoder()

export const sizeOf = (data: Record<string, string>): number =>
  Object.entries(data).reduce((sum, pair) => sum + encoder.encode(pair.join('')).length, 0)

/** So many bytes at most, without halving a character. */
function cut(text: string, most: number): string {
  if (encoder.encode(text).length <= most) return text
  const { read } = encoder.encodeInto(text, new Uint8Array(Math.max(most - 3, 0)))
  return `${text.slice(0, read).trimEnd()}…`
}
