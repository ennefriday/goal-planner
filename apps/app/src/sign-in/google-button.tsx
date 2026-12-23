import { type AuthProblem, authState, signInWithGoogle } from '@goalwren/platform/auth'
import { Button } from '@goalwren/ui/components'
import { useState } from 'react'
import { Problem } from './frame'
import { wordsFor } from './words'

export function GoogleButton({ onDone }: { onDone?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const { form } = wordsFor(problem)
  return (
    <>
      <Button
        wide
        loading={busy}
        onClick={async () => {
          setBusy(true)
          setProblem(await signInWithGoogle())
          setBusy(false)
          // No problem can also mean that the user closed the picker.
          const { account, ended } = authState()
          if (account && !ended) onDone?.()
        }}
      >
        Continue with Google
      </Button>
      {form && <Problem>{form}</Problem>}
    </>
  )
}
