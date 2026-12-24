import { useLive } from '@goalwren/data/react'
import { Button } from '@goalwren/ui/components'
import { useState } from 'react'
import { remember, remembered } from '../remember'
import { useJournalLock } from './use-journal-lock'
import { usePinSheet } from './use-pin-sheet'

const ASKED = 'goalwren.journal-lock.offered'
const AFTER_ENTRIES = 3

/** Offers a lock once, when there is something worth locking. */
export function LockOffer() {
  const { phase } = useJournalLock()
  const { ask, sheet } = usePinSheet()
  const [asked, setAsked] = useState(() => remembered(ASKED) !== null)
  const { value: entries = 0 } = useLive((data) => data.journal.count(AFTER_ENTRIES), [])
  const done = () => {
    remember(ASKED, 'yes')
    setAsked(true)
  }
  return (
    <>
      {!asked && phase === 'off' && entries >= AFTER_ENTRIES && (
        <section
          aria-label="Journal lock"
          className="mb-8 flex flex-col items-start gap-4 rounded-lg bg-surface p-pad-md desk:flex-row desk:items-center"
        >
          <p className="flex-1">
            <strong className="block font-bold">Keep this to yourself?</strong>A PIN can hide your
            journal on this device.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                done()
                ask('set')
              }}
            >
              Set a PIN
            </Button>
            <Button variant="quiet" onClick={done}>
              Not now
            </Button>
          </div>
        </section>
      )}
      {sheet}
    </>
  )
}
