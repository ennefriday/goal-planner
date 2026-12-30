import { askFingerprint } from '@goalwren/platform/biometrics'
import { Button, FieldError, Sheet, toast } from '@goalwren/ui/components'
import { useEffect, useEffectEvent, useState } from 'react'
import { EnterPin } from './enter-pin'
import { LEAST, PinPad } from './pin-pad'
import { useJournalLock } from './use-journal-lock'

export type PinTask = 'set' | 'change' | 'remove' | 'open' | 'export'

const TITLE: Record<PinTask, string> = {
  set: 'Lock your journal',
  change: 'Change PIN',
  remove: 'Turn off the lock',
  open: 'Enter your PIN',
  export: 'Enter your PIN',
}

type PinSheetProps = {
  task: PinTask
  open: boolean
  onClose: () => void
  /** For `export`: the right PIN or finger was given. It opens nothing. */
  onProven?: () => void
}

/** Everything that is done with a PIN in Settings. Give it a new `key` each time it opens. */
export function PinSheet({ task, open, onClose, onProven }: PinSheetProps) {
  const { lock, fingerprint, phase } = useJournalLock()
  const [proven, setProven] = useState(task === 'set')

  // What was proven before the journal locked says nothing about who is there now.
  const isOver = phase === 'locked' && task !== 'open' && task !== 'export'
  const close = useEffectEvent(onClose)
  useEffect(() => {
    if (isOver) close()
  }, [isOver])

  const done = () => {
    onClose()
    onProven?.()
  }
  const finger = async () => {
    if (await askFingerprint('Export your journal')) done()
  }

  const look = async (pin: string) => {
    if (task === 'open') {
      const answer = await lock.unlock(pin)
      if (answer === 'right') onClose()
      return answer
    }
    const answer = await lock.check(pin)
    if (answer !== 'right') return answer
    if (task === 'export') done()
    else if (task === 'change') setProven(true)
    else {
      onClose()
      await lock.remove()
      toast('The journal lock is off')
    }
    return answer
  }
  const save = async (pin: string) => {
    await lock.setPin(pin)
    onClose()
    toast(task === 'set' ? 'Your journal has a lock now' : 'PIN changed')
  }

  return (
    <Sheet open={open} onClose={onClose} title={TITLE[task]}>
      <div className="flex flex-col items-center pb-2">
        {proven ? (
          <NewPin onSave={save} />
        ) : (
          <>
            {task !== 'open' && task !== 'export' && (
              <p className="pb-5 text-center font-semibold">Enter the PIN you have now.</p>
            )}
            <EnterPin
              onTry={look}
              onFingerprint={task === 'export' && fingerprint ? finger : undefined}
            />
          </>
        )}
      </div>
    </Sheet>
  )
}

/** A PIN typed twice, so that a slip doesn't lock anyone out. */
function NewPin({ onSave }: { onSave: (pin: string) => Promise<void> }) {
  const [first, setFirst] = useState<string>()
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState<{ text: string; times: number }>()
  const [busy, setBusy] = useState(false)
  const fail = (text: string) => setProblem((last) => ({ text, times: (last?.times ?? 0) + 1 }))

  const repeat = async (pin: string) => {
    setTyped(pin)
    if (first === undefined || pin.length < first.length) return
    if (pin !== first) {
      fail('The two are not the same. Start again.')
      setFirst(undefined)
      setTyped('')
      return
    }
    setBusy(true)
    try {
      await onSave(pin)
    } catch (error) {
      console.error('Lock', error)
      fail('That couldn’t be saved. Try again.')
      setTyped('')
      setBusy(false)
    }
  }

  return (
    <div className="flex w-full max-w-72 flex-col items-center gap-4">
      <p className="text-center font-semibold" role="status">
        {first === undefined ? 'Choose a PIN of 4 to 6 digits.' : 'Type the same PIN again.'}
      </p>
      <PinPad
        value={typed}
        digits={first?.length}
        disabled={busy}
        wrong={problem?.times}
        onChange={(next) => {
          if (problem) setProblem({ ...problem, text: '' })
          if (first === undefined) setTyped(next)
          else void repeat(next)
        }}
        message={problem?.text && <FieldError>{problem.text}</FieldError>}
      />
      {/* It keeps its place, so the keys don't move. */}
      <div className={first === undefined ? 'w-full' : 'invisible w-full'}>
        <Button
          wide
          disabled={typed.length < LEAST}
          onClick={() => {
            setFirst(typed)
            setTyped('')
          }}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
