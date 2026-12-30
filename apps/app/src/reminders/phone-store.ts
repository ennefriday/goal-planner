/** Small notes kept on this phone only, not synced. */
export function readNote<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key)
    return saved === null ? fallback : JSON.parse(saved)
  } catch {
    return fallback
  }
}

export function saveNote(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage is blocked. What is in memory still works until the app closes.
  }
}

export function removeNote(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage is blocked, so there was none.
  }
}
