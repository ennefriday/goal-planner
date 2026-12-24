import type { PinAnswer } from '@goalwren/platform/journal-lock'
import { FieldError } from '@goalwren/ui/components'
import { useState } from 'react'
import { useSession } from '../session/context'
import { TextButton } from '../sign-in/frame'
import { PinPad } from './pin-pad'
import { useJournalLock } from './use-journal-lock'

const clock = (ms: number) => {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

type EnterPinProps = {
  /** Looks at the PIN. The screen moves on by itself when it was right. */
  onTry: (pin: string) => Promise<PinAnswer>
  onFingerprint?: () => void
}

/** Asks for the PIN there is. It is looked at as soon as the last digit is in. */
export function EnterPin({ onTry, onFingerprint }: EnterPinProps) {
  const { digits, waitLeft } = useJournalLock()
  const { signInAgain } = useSession()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState(0)
  const [failed, setFailed] = useState(false)
  const waiting = waitLeft > 0

  const look = async (pin: string) => {
    setBusy(true)
    setFailed(false)
    try {
      if ((await onTry(pin)) === 'wrong') setWrong((times) => times + 1)
    } catch (error) {
      console.error('Lock', error)
      setFailed(true)
    }
    setTyped('')
    setBusy(false)
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {digits === 0 ? (
        <p className="max-w-72 pb-3 text-center text-muted">
          The PIN can’t be read on this device any more. Signing in again opens your journal.
        </p>
      ) : (
        <PinPad
          value={typed}
          digits={digits}
          disabled={busy || waiting}
          wrong={wrong}
          onFingerprint={onFingerprint}
          onChange={(next) => {
            setTyped(next)
            if (next.length === digits) void look(next)
          }}
          message={
            waiting ? (
              // The time itself is not read aloud every second.
              <p role="status">
                <span className="block font-semibold">
                  Too many tries. Wait <span aria-hidden>{clock(waitLeft)}</span>
                  <span className="sr-only">a while</span>.
                </span>
                <span className="text-muted">Keep Goalwren open meanwhile.</span>
              </p>
            ) : failed ? (
              <FieldError>That didn’t work. Try again.</FieldError>
            ) : (
              wrong > 0 && typed === '' && !busy && <FieldError>Wrong PIN</FieldError>
            )
          }
        />
      )}
      <TextButton onClick={() => signInAgain({ forgotPin: true })}>
        {digits === 0 ? 'Sign in again' : 'Forgot PIN?'}
      </TextButton>
    </div>
  )
}
