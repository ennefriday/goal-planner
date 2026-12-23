import { useSyncExternalStore } from 'react'

function subscribe(callback: () => void) {
  addEventListener('online', callback)
  addEventListener('offline', callback)
  return () => {
    removeEventListener('online', callback)
    removeEventListener('offline', callback)
  }
}

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)
