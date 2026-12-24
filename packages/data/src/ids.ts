import { v3, v5 } from 'uuid'
import type { TableName } from './tables'

// Never change this, or the order of the parts below: every installed app must build the same ids.
const NAMESPACE = '7c0c5c1e-9f0b-4b52-8a35-0d3a1c1f6a47'

export const newId = () => crypto.randomUUID()

/**
 * The one id a row can have when its table allows a single row for these parts, such as a habit and a day.
 * Two devices that are offline then create the same row. The parts are in docs/DATABASE.md, "Fixed ids".
 */
export const fixedId = (table: TableName, ...parts: string[]) =>
  v5([table, ...parts].join(':'), NAMESPACE)

/**
 * The id that the server gives one of the ten life areas a new account starts with: `private.derived_id` in the
 * database. That is an MD5 of the whole name, which is what `v3` makes of a namespace followed by the rest.
 */
export function defaultAreaId(userId: string, colour: string): string {
  const name = new TextEncoder().encode(`goalwren:${userId}:category:${colour}`)
  const id = v3(name.slice(16), name.slice(0, 16))
  return `${id.slice(0, 14)}8${id.slice(15, 19)}a${id.slice(20)}`
}
