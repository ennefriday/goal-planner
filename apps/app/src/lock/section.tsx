import { askFingerprint, fingerprintReady } from '@goalwren/platform/biometrics'
import type { LockAfter } from '@goalwren/platform/journal-lock'
import { Button, SegmentedControl, Switch, toast } from '@goalwren/ui/components'
import { useEffect, useState } from 'react'
import { showProblem } from '../problem'
import { useJournalLock } from './use-journal-lock'
import { usePinSheet } from './use-pin-sheet'

const AFTER: { value: `${LockAfter}`; label: string }[] = [
  { value: '0', label: 'At once' },
  { value: '1', label: '1 minute' },
  { value: '5', label: '5 minutes' },
]

/** Settings: the PIN on the journal. */
export function LockSection() {
  const { phase, after, fingerprint, lock } = useJournalLock()
  const { ask, sheet } = usePinSheet()
  const [canUseFinger, setCanUseFinger] = useState(false)
  useEffect(() => void fingerprintReady().then(setCanUseFinger), [])

  const switchFinger = async (on: boolean) => {
    // Tried once now, so nobody finds out in front of a locked journal that it doesn't work.
    if (on && !(await askFingerprint('Open your journal with this'))) {
      return toast('The fingerprint wasn’t recognised')
    }
    await lock.change({ fingerprint: on })
  }

  return (
    <section aria-labelledby="lock-title" className="flex max-w-md flex-col gap-3 pt-10">
      <h2 id="lock-title" className="font-bold text-title">
        Journal lock
      </h2>
      <p className="text-pretty text-muted">
        A PIN hides your journal on this device. It protects the screen and is not full encryption.
      </p>
      {phase === 'off' && (
        <Button variant="quiet" wide onClick={() => ask('set')}>
          Set a PIN
        </Button>
      )}
      {phase === 'locked' && (
        <Button variant="quiet" wide onClick={() => ask('open')}>
          Unlock to change this
        </Button>
      )}
      {phase === 'open' && (
        <>
          <div className="pt-1">
            <SegmentedControl
              label="Lock when you’re away"
              options={AFTER}
              value={`${after}`}
              onChange={(value) =>
                void lock.change({ after: Number(value) as LockAfter }).catch(showProblem)
              }
            />
            <p className="pt-2 text-label text-muted">Closing Goalwren always locks it.</p>
          </div>
          {(canUseFinger || fingerprint) && (
            <Switch
              label="Open with your fingerprint"
              checked={fingerprint}
              onChange={(on) => void switchFinger(on).catch(showProblem)}
            />
          )}
          <div className="flex flex-col gap-3 pt-1">
            <Button variant="quiet" wide onClick={() => ask('change')}>
              Change PIN
            </Button>
            <Button variant="quiet" wide onClick={() => ask('remove')}>
              Turn off
            </Button>
          </div>
        </>
      )}
      {sheet}
    </section>
  )
}
