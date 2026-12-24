/** What goes to a device. The app on the phone reads it: README.md describes it, and the two must stay the same. */
import type { Item, Job, Slot } from './database'

const VERSION = '1'
/** A push that can't be delivered within this many seconds after its moment is dropped. */
const LIFETIME = 4 * 3600
/** Firebase allows 4,096 bytes, names of the fields included. */
const MOST_BYTES = 4000
const MOST_TITLE = 400

/** Firebase is moving from registration tokens to installation ids, and wants to be told which one it gets. */
type Target = { token: string } | { fid: string }

export type Message = Target & {
  data: Record<string, string>
  android: { priority: 'HIGH' | 'NORMAL'; ttl: string }
}

type Device = Pick<Job, 'user' | 'token'>

const targetOf = ({ token }: Device): Target =>
  /^[\w-]{22}$/.test(token) ? { fid: token } : { token }

export function showMessage(device: Device, item: Item): Message {
  const { id, at, title, body, category, buttons, slots } = item
  const data = {
    v: VERSION,
    kind: 'show',
    user: device.user,
    id: String(id),
    at,
    title: cut(title, MOST_TITLE),
    category,
    ...(buttons && { buttons }),
    slots: JSON.stringify(slots),
    body: '',
  }
  data.body = cut(body, MOST_BYTES - sizeOf(data))
  const left = Math.floor((Date.parse(at) - Date.now()) / 1000) + LIFETIME
  const ttl = Math.min(Math.max(left, 1), LIFETIME)
  return { ...targetOf(device), data, android: { priority: 'HIGH', ttl: `${ttl}s` } }
}

/** Shows nothing, so it must not ask for hurry: Google then takes the hurry from the ones that do show something. */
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
