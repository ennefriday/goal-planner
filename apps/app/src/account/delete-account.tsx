import { deleteAccount } from '@goalwren/platform/auth'
import { Button, Sheet, TextField } from '@goalwren/ui/components'
import { useState } from 'react'
import { useSession } from '../session/context'
import { Problem, TextButton } from '../sign-in/frame'
import { wordsFor } from '../sign-in/words'

/** Removes the account on the server, then everything on this device. */
export function DeleteAccount() {
  const [shown, setShown] = useState({ open: false, key: 0 })
  const close = () => setShown((now) => ({ ...now, open: false }))
  return (
    <div className="pt-2">
      <TextButton onClick={() => setShown(({ key }) => ({ open: true, key: key + 1 }))}>
        Delete account
      </TextButton>
      <Sheet open={shown.open} onClose={close} title="Delete your account?">
        <Confirm key={shown.key} />
      </Sheet>
    </div>
  )
}

function Confirm() {
  const { account, signOut } = useSession()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()
  const matches = typed.trim().toLowerCase() === account.email.toLowerCase()

  const remove = async () => {
    setBusy(true)
    setProblem(undefined)
    const wrong = await deleteAccount()
    if (wrong) {
      setProblem(wordsFor(wrong).form)
      setBusy(false)
      return
    }
    await signOut({ discard: true })
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (matches && !busy) void remove()
      }}
    >
      <p className="text-pretty">
        Everything goes, here and on our server. This can’t be undone. You can export your data
        first.
      </p>
      <TextField
        label="Type your email to confirm"
        help={account.email}
        type="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" variant="danger" wide disabled={!matches} loading={busy}>
        Delete forever
      </Button>
    </form>
  )
}
