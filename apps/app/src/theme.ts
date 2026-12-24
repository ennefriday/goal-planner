import { matchSystemBars } from '@goalwren/platform/system-bars'
import { matchTitleBar } from '@goalwren/platform/window'
import { create } from 'zustand'

export const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

const KEY = 'goalwren.theme'
const systemDark = matchMedia('(prefers-color-scheme: dark)')

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    return THEMES.find((theme) => theme === saved) ?? 'system'
  } catch {
    return 'system'
  }
}

function apply(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && systemDark.matches)
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  matchSystemBars(dark)
  matchTitleBar(theme)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
}

type ThemeState = { theme: Theme; setTheme: (theme: Theme) => void }

export const useTheme = create<ThemeState>((set) => ({
  theme: read(),
  setTheme: (theme) => {
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // Storage is blocked. The choice still applies until the app closes.
    }
    apply(theme)
    set({ theme })
  },
}))

export function startTheme() {
  apply(useTheme.getState().theme)
  systemDark.addEventListener('change', () => apply(useTheme.getState().theme))
}
