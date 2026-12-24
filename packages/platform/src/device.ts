import { Capacitor } from '@capacitor/core'

export const platform = (): 'android' | 'windows' | 'web' =>
  'isTauri' in globalThis ? 'windows' : Capacitor.getPlatform() === 'android' ? 'android' : 'web'
