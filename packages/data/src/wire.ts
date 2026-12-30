/** The one place that turns device rows into what the server speaks, and back. */
import type { TableName } from './tables'

/** One outbox entry as `apply_changes` takes it. */
export interface Change {
  id: string
  table: TableName
  row_id: string
  edited_at: string
  fields: Record<string, unknown>
  /** Journal text only: the `text_change_id` the text had before this edit. */
  base?: string
  /** The server had this before it was put back from a backup. See again.ts. */
  again?: true
  /** Added when it is sent: the last restore this device knows of. After a newer one the server refuses everything. */
  restored?: string | null
  /** Journal text that is sent again: the change that first wrote it. */
  text_id?: string
  /** With it: the last restore this device knew of when it had this text, or null. */
  line?: string | null
}

export type WireRow = { id: string; rev: number; purged_at?: string | null } & Record<
  string,
  unknown
>

const TIMES_OF_DAY = new Set(['time', 'due_time', 'quiet_from', 'quiet_to'])
const NOT_KEPT = new Set(['user_id', 'field_times', 'purged_at'])

export const toSnake = (key: string) =>
  key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const toCamel = (key: string) =>
  key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())

export function toWire(fields: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [toSnake(key), value]))
}

/** Postgres writes `06:00:00` and `+00:00`. The device keeps `06:00` and `Z`, so text can be compared. */
export function fromWire(row: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (NOT_KEPT.has(key)) continue
    let kept = value
    if (typeof value === 'string') {
      if (key === 'at' || key.endsWith('_at')) kept = new Date(value).toISOString()
      else if (TIMES_OF_DAY.has(key)) kept = value.slice(0, 5)
    }
    fields[toCamel(key)] = kept
  }
  return fields
}

/** The later of two exact times. Written the same way, they sort as text. */
export const later = (a: string, b: string) => (a > b ? a : b)

/**
 * Postgres can't store a zero byte or half an emoji (left when text is cut in the middle of one). It would
 * refuse the whole batch, so they are taken out of everything the user enters.
 */
export function cleanText<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/\0|\p{Surrogate}/gu, '') as T
  if (Array.isArray(value)) return value.map(cleanText) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [cleanText(key), cleanText(inner)]),
    ) as T
  }
  return value
}
