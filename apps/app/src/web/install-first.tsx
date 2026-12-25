import { browser, type WayIn, wayIn } from '@goalwren/platform/browser'
import { type ReactNode, useState } from 'react'
import { readNote, saveNote } from '../reminders/phone-store'
import { Install } from './install'

const HERE = 'goalwren.use-it-here'

/**
 * Before signing in, someone on a phone gets the app first. An iPhone keeps its home screen app and Safari apart, so
 * whoever signed in here would have to do it again there. "Use it here" is asked once.
 */
export function InstallFirst({ children }: { children: ReactNode }) {
  const [way, setWay] = useState<WayIn | null>(() =>
    readNote(HERE, false) ? null : wayIn(browser()),
  )
  if (!way) return children
  return (
    <Install
      way={way}
      onUseHere={() => {
        saveNote(HERE, true)
        setWay(null)
      }}
    />
  )
}
