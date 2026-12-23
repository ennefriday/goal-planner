import { v5 } from 'uuid'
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
