/**
 * Where the login session is kept.
 *
 * - **Android:** encrypted with a key that never leaves the phone's Keystore.
 * - **Web and Windows:** the browser's own storage. On Windows that is the app's private folder in the user's
 *   profile. Windows Credential Manager would hide it from no other program of the same user, and its limit of
 *   2,560 bytes is smaller than a session.
 *
 * A value that can't be read any more (a restored phone, a lost key) counts as no value: the user signs in again.
 */
import { Capacitor } from '@capacitor/core'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'

export interface SecureStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

/** Reading from the Keystore takes long enough to notice, and the session is read before every request. */
const read = new Map<string, Promise<string | null>>()

const keystore: SecureStorage = {
  getItem(key) {
    const known = read.get(key)
    if (known) return known
    // The plugin rejects both a missing value and one it can't decrypt.
    const value = SecureStoragePlugin.get({ key }).then(
      (answer) => answer.value,
      () => null,
    )
    read.set(key, value)
    return value
  },
  async setItem(key, value) {
    read.set(key, Promise.resolve(value))
    await SecureStoragePlugin.set({ key, value })
  },
  async removeItem(key) {
    read.set(key, Promise.resolve(null))
    await SecureStoragePlugin.remove({ key }).catch(() => {}) // there was none
  },
}

const browser: SecureStorage = {
  getItem: async (key) => localStorage.getItem(key),
  setItem: async (key, value) => localStorage.setItem(key, value),
  removeItem: async (key) => localStorage.removeItem(key),
}

const storage = () => (Capacitor.getPlatform() === 'android' ? keystore : browser)

export const secureStorage: SecureStorage = {
  getItem: (key) => storage().getItem(key),
  setItem: (key, value) => storage().setItem(key, value),
  removeItem: (key) => storage().removeItem(key),
}
