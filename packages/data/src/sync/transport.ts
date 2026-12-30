import type { Incoming } from '../incoming'
import type { ChangeResult, Failure } from '../outbox'
import type { TableName } from '../tables'
import type { Change, WireRow } from '../wire'

export type ApplyAnswer =
  | { ok: true; server_time: string; rev: number; results: ChangeResult[] }
  | { ok: false; server_time: string; failed: Failure[] }

export interface PullAnswer {
  rows: Incoming[]
  rev: number
  more: boolean
  reset: boolean
  server_time: string
  /** When the server was put back from a backup, and the last change number it had then. An older server doesn't say. */
  restores?: string[]
  restored_rev?: number | null
}

/** In bytes, as the server counts them. */
export interface Room {
  used: number
  limit: number
}

/** How the sync engine reaches the server. The formats are in supabase/README.md. */
export interface Transport {
  apply(changes: Change[]): Promise<ApplyAnswer>
  pull(since: number, max: number): Promise<PullAnswer>
  /** The user's latest change number, or 0 for an account that has never synced. */
  latestRev(): Promise<number>
  /** How much the account holds, and how much it may hold. */
  room(): Promise<Room>
  /** Removes everything in the trash for good. */
  emptyTrash(): Promise<void>
  /** A table's current rows, or for tables with a `day` those from a day on. */
  read(table: TableName, fromDay?: string): Promise<WireRow[]>
  /** Calls back when another device may have sent something. Returns a function that stops. */
  onRemoteChange(callback: (rev?: number) => void): () => void
}

/**
 * Why a call failed:
 * - `failed`       no connection, or a problem at the server. Trying again later can help
 * - `refused`      the server can't read something in the batch
 * - `signed_out`   the user has to sign in again
 * - `account_gone` the account was deleted
 */
export type TransportProblem = 'failed' | 'refused' | 'signed_out' | 'account_gone'

export class TransportError extends Error {
  override name = 'TransportError'
  constructor(
    readonly problem: TransportProblem,
    message: string,
  ) {
    super(message)
  }
}
