import type { Sync } from '@goalwren/data'
import type { Account } from '@goalwren/platform/auth'
import { createContext, useContext } from 'react'
import type { Mark } from './sync-mark'

export interface SignInAgain {
  /** Signing in then takes the lock off the journal. */
  forgotPin?: boolean
}

export interface Session {
  account: Account
  sync: Sync
  mark: Mark
  /** This device can't sync until the user signs in again. */
  ended: boolean
  /** Opens the sign-in screen for this account. Its things stay open behind it. */
  signInAgain: (options?: SignInAgain) => void
  /** Clears this device. Unless `discard` is set, it does so only when everything has been sent. */
  signOut: (options?: { discard?: boolean }) => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs SignedIn above it')
  return session
}
